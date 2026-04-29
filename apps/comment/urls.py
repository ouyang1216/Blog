# apps/comment/urls.py
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.comment.views import CommentViewSet

app_name = 'comment'

router = DefaultRouter()
router.register(r'comments', CommentViewSet, basename='comment')

urlpatterns = [
    path('', include(router.urls)),
]
