# apps/comment/admin.py
from django.contrib import admin
from apps.comment.models import Comment


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ('user', 'article', 'content', 'is_approved', 'created_at')
    search_fields = ('user__username', 'article__title', 'content')
    list_filter = ('is_approved', 'created_at')
    list_editable = ('is_approved',)
    list_per_page = 20
    ordering = ('-created_at',)
    readonly_fields = ('created_at', 'updated_at')
    raw_id_fields = ('user', 'article', 'parent')
    list_display_links = ('user',)
    fieldsets = (
        ('基本信息', {
            'fields': ('user', 'article', 'parent')
        }),
        ('内容', {
            'fields': ('content',)
        }),
        ('状态', {
            'fields': ('is_approved',)
        }),
        ('时间', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
