from django.urls import path
from frontend import views

urlpatterns = [
    path('', views.home, name='home'),
    path('login/', views.login_view, name='login'),
    path('register/', views.register, name='register'),
    path('logout/', views.logout_view, name='logout'),
    path('test/', views.test_view, name='test'),
    path('profile/', views.user_profile, name='user_profile'),
    path('categories/', views.categories, name='categories'),
    path('category/<slug:category_slug>/', views.category_detail, name='category_detail'),
    path('popular/', views.popular, name='popular'),
    path('article/<int:article_id>/', views.article_detail, name='article_detail'),
    path('article/<int:article_id>/like/', views.like_article, name='like_article'),
    path('article/<int:article_id>/comment/', views.add_comment, name='add_comment'),
    path('article/<int:article_id>/collect/', views.collect_article, name='collect_article'),
    path('article/<int:article_id>/edit/', views.edit_article, name='edit_article'),
    path('article/<int:article_id>/delete/', views.delete_article, name='delete_article'),
    path('comment/<int:comment_id>/delete/', views.delete_comment, name='delete_comment'),
    path('create/', views.create_article, name='create_article'),
    path('search/', views.search, name='search'),
]
