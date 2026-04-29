from django.urls import path
from auth_app.views import logout_view

urlpatterns = [
    path('logout/', logout_view, name='logout'),
]
