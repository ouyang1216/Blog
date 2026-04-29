from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.extensions.views import PluginViewSet, IntegrationViewSet

app_name = 'extensions'

router = DefaultRouter()
router.register(r'plugins', PluginViewSet, basename='plugin')
router.register(r'integrations', IntegrationViewSet, basename='integration')

urlpatterns = [
    path('', include(router.urls)),
]
