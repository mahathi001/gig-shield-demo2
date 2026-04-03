from datetime import date, datetime, timedelta
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from policies.models import ExclusionAcknowledgment, WeeklyPolicy
from policies.premium_engine import calculate_weekly_premium
from policies.serializers import PurchaseSerializer, WeeklyPolicySerializer
from workers.models import WorkerProfile


class PremiumPreviewView(APIView):
    """GET ?tier=standard&week_start=optional"""

    def get(self, request):
        prof, _ = WorkerProfile.objects.get_or_create(
            user=request.user, defaults={"city_zone": f"{request.user.city} {request.user.zone}"}
        )
        tier = request.query_params.get("tier", "standard")
        ws_raw = request.query_params.get("week_start")
        if ws_raw:
            s = str(ws_raw).strip()
            try:
                if len(s) >= 10 and s[4] == "-" and s[7] == "-" and "T" not in s[:10]:
                    ws = date.fromisoformat(s[:10])
                else:
                    ws = datetime.fromisoformat(s.replace("Z", "+00:00")).date()
            except ValueError:
                return Response(
                    {"error": "Invalid week_start; use an ISO date (YYYY-MM-DD)."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            ws = timezone.localdate()
        ws = ws - timedelta(days=ws.weekday())
        return Response(calculate_weekly_premium(prof, tier, ws))


class PolicyListView(generics.ListAPIView):
    serializer_class = WeeklyPolicySerializer

    def get_queryset(self):
        return WeeklyPolicy.objects.filter(worker=self.request.user)


class ActivePolicyView(APIView):
    def get(self, request):
        today = timezone.localdate()
        p = (
            WeeklyPolicy.objects.filter(worker=request.user, status="ACTIVE", week_start__lte=today, week_end__gte=today)
            .order_by("-week_start")
            .first()
        )
        if not p:
            return Response({"active": None})
        return Response({"active": WeeklyPolicySerializer(p).data})


class PolicyDetailView(generics.RetrieveAPIView):
    serializer_class = WeeklyPolicySerializer

    def get_queryset(self):
        return WeeklyPolicy.objects.filter(worker=self.request.user)


class PurchaseView(APIView):
    def post(self, request):
        ser = PurchaseSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if not ser.validated_data["exclusions_acknowledged"]:
            return Response({"error": "Must acknowledge exclusions"}, status=status.HTTP_400_BAD_REQUEST)
        tier_raw = ser.validated_data["tier"]
        ws = ser.validated_data.get("week_start") or timezone.localdate()
        ws = ws - timedelta(days=ws.weekday())
        we = ws + timedelta(days=6)
        prof, _ = WorkerProfile.objects.get_or_create(
            user=request.user, defaults={"city_zone": f"{request.user.city} {request.user.zone}"}
        )
        prof.city_zone = f"{request.user.city} {request.user.zone}".strip()
        prof.save(update_fields=["city_zone"])
        upi = (ser.validated_data.get("upi_id") or "").strip()
        if upi:
            request.user.upi_id = upi[:50]
            request.user.save(update_fields=["upi_id"])
        if WeeklyPolicy.objects.filter(
            worker=request.user,
            week_start=ws,
            status=WeeklyPolicy.Status.ACTIVE,
        ).exists():
            return Response(
                {"error": "You already have an active policy for this week."},
                status=status.HTTP_409_CONFLICT,
            )
        breakdown = calculate_weekly_premium(prof, tier_raw, ws)
        try:
            with transaction.atomic():
                policy = WeeklyPolicy.objects.create(
                    worker=request.user,
                    week_start=ws,
                    week_end=we,
                    premium_paid=Decimal(str(breakdown["final_premium"])),
                    coverage_amount=Decimal(str(breakdown["coverage_amount"])),
                    tier=tier_raw.upper() if isinstance(tier_raw, str) else "STANDARD",
                    exclusions_acknowledged=True,
                    exclusions_version=ser.validated_data.get("exclusions_version") or "v1.0",
                    expected_loss_amount=Decimal(str(breakdown.get("expected_loss_estimate") or 0)),
                    zone_risk_multiplier=breakdown.get("combined_multiplier"),
                    premium_breakdown=breakdown,
                )
                ExclusionAcknowledgment.objects.create(
                    worker=request.user,
                    policy=policy,
                    exclusions_version=policy.exclusions_version,
                    ip_address=ser.validated_data.get("ip_address"),
                    device_fingerprint=ser.validated_data.get("device_fingerprint") or "",
                )
        except IntegrityError:
            return Response(
                {"error": "You already have an active policy for this week."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response({"policy": WeeklyPolicySerializer(policy).data, "premium_breakdown": breakdown}, status=status.HTTP_201_CREATED)


class CancelPolicyView(APIView):
    def post(self, request, pk):
        p = get_object_or_404(WeeklyPolicy, pk=pk, worker=request.user)
        p.status = WeeklyPolicy.Status.CANCELLED
        p.cancellation_reason = request.data.get("reason", "")
        p.save(update_fields=["status", "cancellation_reason"])
        return Response(WeeklyPolicySerializer(p).data)
