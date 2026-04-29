# apps/user/admin.py
from django.contrib import admin
from apps.user.models import User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ('username', 'email', 'first_name', 'last_name', 'is_active', 'is_staff', 'is_superuser', 'last_login', 'date_joined')
    search_fields = ('username', 'email', 'first_name', 'last_name')
    list_filter = ('is_active', 'is_staff', 'is_superuser')
    list_editable = ('is_active', 'is_staff', 'is_superuser')
    list_per_page = 20
    ordering = ('-date_joined',)
    readonly_fields = ('last_login', 'date_joined')
    list_display_links = ('username',)
    fieldsets = (
        ('基本信息', {
            'fields': ('username', 'email', 'first_name', 'last_name', 'avatar', 'bio', 'website')
        }),
        ('权限', {
            'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')
        }),
        ('时间', {
            'fields': ('last_login', 'date_joined'),
            'classes': ('collapse',)
        }),
    )
