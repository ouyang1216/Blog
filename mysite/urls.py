"""mysite URL Configuration

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/2.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from django.contrib.auth import logout
from django.shortcuts import redirect
from django.conf import settings
from django.conf.urls.static import static
from apps.ai_views import ai_generate

# 自定义Admin站点
admin.site.site_title = '我的博客管理系统'
admin.site.site_header = '我的博客管理系统'
admin.site.index_title = '首页'

# 退出登录视图函数
def logout_view(request):
    logout(request)
    return redirect('/')

# 首页视图函数
def home_view(request):
    return redirect('/frontend/')

urlpatterns = [
    path('admin/', admin.site.urls),
    path('logout/', logout_view, name='logout'),
    path('', home_view, name='home'),
    # 前端应用路由
    path('frontend/', include('frontend.urls')),
    # API路由
    path('api/user/', include('apps.user.urls', namespace='user')),
    path('api/article/', include('apps.article.urls', namespace='article')),
    path('api/comment/', include('apps.comment.urls', namespace='comment')),
    path('api/system/', include('apps.system.urls', namespace='system')),
    path('api/backup/', include('apps.backup.urls', namespace='backup')),
    path('api/extensions/', include('apps.extensions.urls', namespace='extensions')),
    path('api/ai/generate/', ai_generate, name='ai_generate'),
    path('api/ai/generate', ai_generate, name='ai_generate_no_slash'),
]

# 添加媒体文件的URL路由
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
