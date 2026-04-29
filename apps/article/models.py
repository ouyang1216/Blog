# apps/article/models.py
from django.db import models
from apps.user.models import User
from ckeditor_uploader.fields import RichTextUploadingField


class Category(models.Model):
    """文章分类"""
    name = models.CharField(max_length=50, verbose_name='分类名称')
    slug = models.SlugField(max_length=50, unique=True, verbose_name='分类别名')
    description = models.TextField(max_length=200, null=True, blank=True, verbose_name='分类描述')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='更新时间')
    
    class Meta:
        verbose_name = '分类'
        verbose_name_plural = '分类'
        ordering = ['-created_at']
    
    def __str__(self):
        return self.name


class Tag(models.Model):
    """文章标签"""
    name = models.CharField(max_length=30, verbose_name='标签名称')
    slug = models.SlugField(max_length=30, unique=True, verbose_name='标签别名')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    
    class Meta:
        verbose_name = '标签'
        verbose_name_plural = '标签'
        ordering = ['-created_at']
    
    def __str__(self):
        return self.name


class Article(models.Model):
    """文章模型"""
    title = models.CharField(max_length=100, verbose_name='标题')
    slug = models.SlugField(max_length=100, unique=True, verbose_name='文章别名')
    content = RichTextUploadingField(verbose_name='内容')
    excerpt = models.TextField(max_length=200, null=True, blank=True, verbose_name='摘要')
    cover = models.ImageField(upload_to='article_covers/', null=True, blank=True, verbose_name='封面图')
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name='articles', verbose_name='作者')
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, verbose_name='分类')
    tags = models.ManyToManyField(Tag, blank=True, verbose_name='标签')
    views = models.PositiveIntegerField(default=0, verbose_name='阅读量')
    likes = models.PositiveIntegerField(default=0, verbose_name='点赞数')
    is_published = models.BooleanField(default=False, verbose_name='是否发布')
    published_at = models.DateTimeField(null=True, blank=True, verbose_name='发布时间')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='更新时间')
    
    class Meta:
        verbose_name = '文章'
        verbose_name_plural = '文章'
        ordering = ['-published_at', '-created_at']
    
    def __str__(self):
        return self.title


class ArticleLike(models.Model):
    """文章点赞"""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='user_likes', verbose_name='用户')
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name='article_likes', verbose_name='文章')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='点赞时间')
    
    class Meta:
        verbose_name = '文章点赞'
        verbose_name_plural = '文章点赞'
        unique_together = ('user', 'article')  # 确保用户对同一文章只能点赞一次
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.user.username} 点赞了 {self.article.title}'


class ArticleCollection(models.Model):
    """文章收藏"""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='collections', verbose_name='用户')
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name='collections', verbose_name='文章')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='收藏时间')
    
    class Meta:
        verbose_name = '文章收藏'
        verbose_name_plural = '文章收藏'
        unique_together = ('user', 'article')  # 确保用户对同一文章只能收藏一次
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.user.username} 收藏了 {self.article.title}'


class ArticleVersion(models.Model):
    """文章版本控制"""
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name='versions', verbose_name='文章')
    title = models.CharField(max_length=100, verbose_name='标题')
    content = RichTextUploadingField(verbose_name='内容')
    excerpt = models.TextField(max_length=200, null=True, blank=True, verbose_name='摘要')
    author = models.ForeignKey(User, on_delete=models.CASCADE, verbose_name='作者')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    version_number = models.IntegerField(verbose_name='版本号')
    
    class Meta:
        verbose_name = '文章版本'
        verbose_name_plural = '文章版本'
        ordering = ['-version_number']
    
    def __str__(self):
        return f'{self.article.title} - 版本 {self.version_number}'


class ArticleDraft(models.Model):
    """文章草稿"""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='drafts', verbose_name='用户')
    title = models.CharField(max_length=100, verbose_name='标题')
    content = RichTextUploadingField(verbose_name='内容')
    excerpt = models.TextField(max_length=200, null=True, blank=True, verbose_name='摘要')
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, verbose_name='分类')
    tags = models.ManyToManyField(Tag, blank=True, verbose_name='标签')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='更新时间')
    
    class Meta:
        verbose_name = '文章草稿'
        verbose_name_plural = '文章草稿'
        ordering = ['-updated_at']
    
    def __str__(self):
        return f'{self.title} - 草稿'
