# apps/system/urls.py
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.system.views import SystemLogViewSet, SystemConfigViewSet

app_name = 'system'

router = DefaultRouter()
router.register(r'logs', SystemLogViewSet, basename='system-log')
router.register(r'configs', SystemConfigViewSet, basename='system-config')

urlpatterns = [
    path('', include(router.urls)),
]
