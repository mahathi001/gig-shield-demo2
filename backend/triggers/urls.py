from django.urls import path

from triggers.views import TriggerHistoryView, TriggerListView, TriggerLiveView, TriggerSimulateView

urlpatterns = [
    path("", TriggerListView.as_view()),
    path("simulate/", TriggerSimulateView.as_view()),
    path("live/", TriggerLiveView.as_view()),
    path("history/", TriggerHistoryView.as_view()),
]
