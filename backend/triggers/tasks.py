"""Celery tasks: weather monitoring and claim processing."""
from __future__ import annotations

import uuid
from decimal import Decimal

from celery import shared_task
from django.utils import timezone

from claims.exclusions import ExclusionEngine
from claims.models import Claim
from claims.payout_calc import calculate_payout
from ml_app.fraud_detection import run_full_fraud_detection
from policies.models import WeeklyPolicy
from triggers.models import DisruptionTrigger, MunicipalAlert
from triggers.weather import fetch_open_meteo


@shared_task(bind=True, max_retries=3)
def monitor_weather_triggers(self):
    from triggers.models import City

    for city in City.objects.filter(monitoring_active=True):
        try:
            data = fetch_open_meteo(city.lat, city.lon)
            triggered_ids = []
            zone = city.default_zone or city.name
            if data["rain_6h"] > 50:
                triggered_ids.append(_fire_trigger("RAIN", city, data["rain_6h"], data["rain_6h"], zone=zone))
            if data["temperature_2m_max"] > 42:
                triggered_ids.append(_fire_trigger("HEAT", city, data["temperature_2m_max"], data["temperature_2m_max"], zone=zone))
            if data.get("aqi", 0) > 350:
                triggered_ids.append(_fire_trigger("AQI", city, data["aqi"], data["aqi"], zone=zone))
            for m in MunicipalAlert.objects.filter(city=city.name, is_active=True, alert_type="FLOOD"):
                triggered_ids.append(
                    _fire_trigger("FLOOD", city, float(m.severity * 20), float(m.severity), zone=m.zone or "")
                )
            for tid in filter(None, triggered_ids):
                process_trigger_claims.delay(tid)
        except Exception as exc:
            self.retry(exc=exc, countdown=60)


def _fire_trigger(
    kind: str,
    city,
    actual: float,
    threshold: float,
    zone: str = "",
    duration_hours: float = 3,
    source: str = "open_meteo",
):
    if kind == "RAIN":
        sev = 1 if actual <= 75 else 2 if actual <= 100 else 3 if actual <= 150 else 4 if actual <= 200 else 5
    elif kind == "HEAT":
        sev = min(5, max(1, int((actual - 40) / 2)))
    else:
        sev = min(5, max(1, int(actual / 100)))
    z = zone or city.default_zone or city.name
    tr = DisruptionTrigger.objects.create(
        trigger_type=kind,
        city=city.name,
        zone=z,
        severity=sev,
        threshold_value=float(threshold),
        actual_value=float(actual),
        triggered_at=timezone.now(),
        duration_hours=duration_hours,
        source=source,
    )
    return tr.id


@shared_task
def process_trigger_claims(trigger_id: int):
    from payouts.services import process_payout_task

    trigger = DisruptionTrigger.objects.get(id=trigger_id)
    if trigger.is_excluded_event:
        return {"skipped": True, "reason": trigger.exclusion_reason}
    exclusion_engine = ExclusionEngine()
    week_date = trigger.triggered_at.date()
    affected = WeeklyPolicy.objects.filter(
        worker__zone=trigger.zone,
        worker__city=trigger.city,
        status="ACTIVE",
        week_start__lte=week_date,
        week_end__gte=week_date,
    ).select_related("worker")
    results = []
    for policy in affected:
        worker = policy.worker
        ex = exclusion_engine.check_claim(None, trigger, policy)
        if ex["is_excluded"]:
            continue
        payout_calc = calculate_payout(worker, trigger, policy)
        if payout_calc["excluded"]:
            continue
        duplicate = Claim.objects.filter(worker=worker, trigger=trigger, status__in=["PENDING", "APPROVED", "MANUAL_REVIEW"])
        if duplicate.exists():
            continue
        best_amount = payout_calc["amount"]
        related_ids = [trigger.id]
        for other in (
            DisruptionTrigger.objects.filter(city=trigger.city, zone=trigger.zone, triggered_at__date=trigger.triggered_at.date())
            .exclude(id=trigger.id)
            .filter(is_active=True)
        ):
            alt = calculate_payout(worker, other, policy)
            if not alt["excluded"] and alt["amount"] > best_amount:
                best_amount = alt["amount"]
                related_ids = [other.id, trigger.id]
        claim = Claim.objects.create(
            worker=worker,
            policy=policy,
            trigger=trigger,
            claimed_amount=best_amount,
            approved_amount=Decimal("0"),
            exclusion_check_passed=True,
            payout_calculation=payout_calc.get("calculation", {}),
            related_trigger_ids=related_ids,
        )
        metadata = {"zone_match_score": 0.95, "device_consistency_score": 0.95}
        fraud = run_full_fraud_detection(claim, trigger, worker, metadata)
        claim.fraud_score = fraud["fraud_score"]
        claim.fraud_flags = fraud["hard_fails"] + fraud["warnings"]
        claim.fraud_model_version = fraud["model_version"]
        claim.status = fraud["status"]
        claim.approved_amount = best_amount if fraud["status"] == "APPROVED" else Decimal("0")
        claim.auto_processed = True
        claim.processed_at = timezone.now()
        if ex.get("exclusion_id"):
            claim.exclusion_id = ex["exclusion_id"]
        claim.save()
        if claim.status == "APPROVED":
            process_payout_task.delay(claim.id)
        results.append({"worker": worker.id, "status": claim.status, "amount": str(claim.approved_amount)})
    total = sum(Decimal(str(r["amount"])) for r in results if r["status"] == "APPROVED")
    trigger.affected_workers_count = len(results)
    trigger.total_payout_triggered = total
    trigger.save(update_fields=["affected_workers_count", "total_payout_triggered"])
    return results


