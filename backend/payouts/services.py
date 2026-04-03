"""Payout simulation and receipt generation."""
from __future__ import annotations

import uuid
from decimal import Decimal

from celery import shared_task
from django.conf import settings
from django.utils import timezone

from claims.models import Claim
from payouts.models import Payout


@shared_task
def process_payout_task(claim_id: int):
    claim = Claim.objects.select_related("worker").get(id=claim_id)
    if claim.payout_ref:
        return {"ok": True, "existing": claim.payout_ref}
    ref = f"GS{uuid.uuid4().hex[:12].upper()}"
    payout = Payout.objects.create(
        claim=claim,
        amount=claim.approved_amount,
        method=Payout.Method.UPI,
        upi_id=claim.worker.upi_id or "pending@upi",
        transaction_ref=ref,
        status=Payout.Status.SUCCESS,
        completed_at=timezone.now(),
    )
    claim.payout_ref = ref
    claim.save(update_fields=["payout_ref"])
    if settings.DEBUG:
        generate_receipt_pdf.run(payout.id)
    else:
        generate_receipt_pdf.delay(payout.id)
    return {"transaction_ref": ref, "amount": str(payout.amount)}


@shared_task
def generate_receipt_pdf(payout_id: int):
    from pathlib import Path

    from django.conf import settings

    payout = Payout.objects.get(id=payout_id)
    media = Path(settings.MEDIA_ROOT) / "receipts"
    media.mkdir(parents=True, exist_ok=True)
    pdf_path = media / f"{payout.transaction_ref}.pdf"
    try:
        from weasyprint import HTML

        html = f"""<html><body><h1>GigShield Receipt</h1><p>Ref: {payout.transaction_ref}</p><p>Amount: {payout.amount}</p></body></html>"""
        HTML(string=html).write_pdf(str(pdf_path))
    except Exception:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas

        c = canvas.Canvas(str(pdf_path), pagesize=letter)
        c.drawString(100, 750, f"GigShield Receipt {payout.transaction_ref}")
        c.drawString(100, 730, f"Amount: {payout.amount}")
        c.save()
    rel = f"/media/receipts/{payout.transaction_ref}.pdf"
    payout.receipt_url = rel
    payout.save(update_fields=["receipt_url"])
    return str(pdf_path)
