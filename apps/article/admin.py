# apps/article/admin.py
from django.contrib import admin
from apps.article.models import Article, Category, Tag, ArticleLike, ArticleCollection


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'created_at')
    search_fields = ('name', 'slug')
    prepopulated_fields = {'slug': ('name',)}
    list_per_page = 20
    ordering = ('-created_at',)
    list_display_links = ('name',)


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'created_at')
    search_fields = ('name', 'slug')
    prepopulated_fields = {'slug': ('name',)}
    list_per_page = 20
    ordering = ('-created_at',)
    list_display_links = ('name',)


@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ('title', 'author', 'category', 'is_published', 'published_at', 'created_at', 'views', 'likes')
    search_fields = ('title', 'content', 'author__username', 'category__name')
    list_filter = ('is_published', 'category', 'author')
    list_editable = ('is_published',)
    prepopulated_fields = {'slug': ('title',)}
    date_hierarchy = 'published_at'
    list_per_page = 20
    ordering = ('-published_at',)
    readonly_fields = ('created_at', 'updated_at', 'views', 'likes')
    filter_horizontal = ('tags',)
    list_display_links = ('title',)
    fieldsets = (
        ('基本信息', {
            'fields': ('title', 'slug', 'author', 'category', 'tags')
        }),
        ('内容', {
            'fields': ('content', 'excerpt')
        }),
        ('状态', {
            'fields': ('is_published', 'published_at')
        }),
        ('统计', {
            'fields': ('views', 'likes', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(ArticleLike)
class ArticleLikeAdmin(admin.ModelAdmin):
    list_display = ('user', 'article', 'created_at')
    search_fields = ('user__username', 'article__title')
    list_filter = ('created_at',)
    list_per_page = 20
    ordering = ('-created_at',)
    readonly_fields = ('created_at',)
    list_display_links = ('user',)


@admin.register(ArticleCollection)
class ArticleCollectionAdmin(admin.ModelAdmin):
    list_display = ('user', 'article', 'created_at')
    search_fields = ('user__username', 'article__title')
    list_filter = ('created_at',)
    list_per_page = 20
    ordering = ('-created_at',)
    readonly_fields = ('created_at',)
    list_display_links = ('user',)
