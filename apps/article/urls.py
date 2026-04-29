# apps/article/urls.py
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.article.views import ArticleViewSet, CategoryViewSet, TagViewSet, ArticleDraftViewSet

app_name = 'article'

router = DefaultRouter()
router.register(r'articles', ArticleViewSet, basename='article')
router.register(r'categories', CategoryViewSet, basename='category')
router.register(r'tags', TagViewSet, basename='tag')
router.register(r'drafts', ArticleDraftViewSet, basename='draft')

urlpatterns = [
    path('', include(router.urls)),
]
