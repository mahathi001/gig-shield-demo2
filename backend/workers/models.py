from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        WORKER = "WORKER", "Worker"
        ADMIN = "ADMIN", "Admin"

    class Platform(models.TextChoices):
        ZOMATO = "ZOMATO", "Zomato"
        SWIGGY = "SWIGGY", "Swiggy"

    role = models.CharField(max_length=10, choices=Role.choices, default=Role.WORKER)
    phone = models.CharField(max_length=15, unique=True)
    city = models.CharField(max_length=100, blank=True, default="")
    zone = models.CharField(max_length=100, blank=True, default="")
    platform = models.CharField(max_length=10, choices=Platform.choices, default=Platform.SWIGGY)
    avg_daily_earnings = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    upi_id = models.CharField(max_length=50, blank=True, default="")
    joined_date = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.username} ({self.role})"


class WorkerProfile(models.Model):
    class KycDoc(models.TextChoices):
        AADHAAR = "AADHAAR", "Aadhaar"
        PAN = "PAN", "PAN"
        DRIVING_LICENSE = "DRIVING_LICENSE", "Driving License"

    class RiskTier(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="worker_profile")
    kyc_verified = models.BooleanField(default=False)
    kyc_document_type = models.CharField(max_length=20, choices=KycDoc.choices, default=KycDoc.AADHAAR)
    kyc_document_hash = models.CharField(max_length=64, blank=True, default="")
    total_deliveries = models.IntegerField(default=0)
    active_since = models.DateField(null=True, blank=True)
    risk_score = models.FloatField(default=50.0)
    risk_tier = models.CharField(max_length=10, choices=RiskTier.choices, default=RiskTier.MEDIUM)
    city_zone = models.CharField(max_length=100, blank=True, default="")
    historical_claims_count = models.IntegerField(default=0)
    last_risk_computed_at = models.DateTimeField(null=True, blank=True)
    device_fingerprint_hash = models.CharField(max_length=64, blank=True, default="")

    def __str__(self):
        return f"Profile {self.user_id}"
