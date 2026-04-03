import os
from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "gigshield.settings")
app = Celery("gigshield")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    "monitor-weather": {
        "task": "triggers.tasks.monitor_weather_triggers",
        "schedule": 300.0,
    },
}
