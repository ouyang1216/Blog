from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.backup.views import BackupViewSet

app_name = 'backup'

router = DefaultRouter()
router.register(r'backups', BackupViewSet, basename='backup')

urlpatterns = [
    path('', include(router.urls)),
]
