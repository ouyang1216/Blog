from django.db import models
from django.utils import timezone


class Plugin(models.Model):
    """插件模型"""
    STATUS_CHOICES = (
        ('enabled', '已启用'),
        ('disabled', '已禁用'),
    )
    
    name = models.CharField(max_length=100, verbose_name='插件名称')
    slug = models.SlugField(max_length=100, unique=True, verbose_name='插件标识')
    description = models.TextField(verbose_name='插件描述')
    version = models.CharField(max_length=50, verbose_name='插件版本')
    author = models.CharField(max_length=100, verbose_name='作者')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='disabled', verbose_name='状态')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='更新时间')
    
    class Meta:
        verbose_name = '插件'
        verbose_name_plural = '插件'
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.name} - {self.get_status_display()}'


class Integration(models.Model):
    """第三方服务集成模型"""
    STATUS_CHOICES = (
        ('enabled', '已启用'),
        ('disabled', '已禁用'),
    )
    
    name = models.CharField(max_length=100, verbose_name='集成名称')
    slug = models.SlugField(max_length=100, unique=True, verbose_name='集成标识')
    description = models.TextField(verbose_name='集成描述')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='disabled', verbose_name='状态')
    api_key = models.CharField(max_length=255, null=True, blank=True, verbose_name='API密钥')
    api_secret = models.CharField(max_length=255, null=True, blank=True, verbose_name='API密钥')
    config = models.TextField(null=True, blank=True, verbose_name='配置')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='更新时间')
    
    class Meta:
        verbose_name = '第三方服务集成'
        verbose_name_plural = '第三方服务集成'
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.name} - {self.get_status_display()}'
