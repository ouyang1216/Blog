# apps/system/admin.py
from django.contrib import admin
from apps.system.models import SystemLog, SystemConfig


@admin.register(SystemLog)
class SystemLogAdmin(admin.ModelAdmin):
    list_display = ('user', 'action', 'resource', 'ip_address', 'created_at')
    search_fields = ('user__username', 'action', 'resource', 'ip_address')
    list_filter = ('action', 'created_at')
    date_hierarchy = 'created_at'
    list_per_page = 20
    ordering = ('-created_at',)
    readonly_fields = ('created_at',)
    list_display_links = ('user',)
    fieldsets = (
        ('基本信息', {
            'fields': ('user', 'action', 'resource', 'ip_address')
        }),
        ('时间', {
            'fields': ('created_at',),
            'classes': ('collapse',)
        }),
    )


@admin.register(SystemConfig)
class SystemConfigAdmin(admin.ModelAdmin):
    list_display = ('key', 'value', 'is_active', 'updated_at')
    search_fields = ('key', 'value')
    list_filter = ('is_active',)
    list_editable = ('is_active',)
    list_per_page = 20
    ordering = ('key',)
    readonly_fields = ('updated_at',)
    list_display_links = ('key',)
    fieldsets = (
        ('配置', {
            'fields': ('key', 'value', 'is_active')
        }),
        ('时间', {
            'fields': ('updated_at',),
            'classes': ('collapse',)
        }),
    )
