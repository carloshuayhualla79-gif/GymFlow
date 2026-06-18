from django.urls import path

from .views import (
    MySubscriptionView,
    PlansView,
    CheckoutView,
    CulqiWebhookView,
    PlatformSubscriptionsView,
    AdminActivateSubscriptionView,
)

urlpatterns = [
    path("subscription/", MySubscriptionView.as_view(), name="my-subscription"),
    path("plans/", PlansView.as_view(), name="billing-plans"),
    path("checkout/", CheckoutView.as_view(), name="billing-checkout"),
    path("webhook/culqi/", CulqiWebhookView.as_view(), name="culqi-webhook"),
    path("subscriptions/", PlatformSubscriptionsView.as_view(), name="platform-subscriptions"),
    path("subscriptions/<uuid:gym_id>/activate/", AdminActivateSubscriptionView.as_view(), name="activate-subscription"),
]
