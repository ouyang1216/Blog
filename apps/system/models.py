# apps/system/models.py
from django.db import models
from apps.user.models import User


class SystemLog(models.Model):
    """系统日志"""
    ACTION_CHOICES = (
        ('login', '登录'),
        ('logout', '登出'),
        ('create', '创建'),
        ('update', '更新'),
        ('delete', '删除'),
        ('other', '其他'),
    )
    
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, verbose_name='操作用户')
    action = models.CharField(max_length=20, choices=ACTION_CHOICES, verbose_name='操作类型')
    resource = models.CharField(max_length=100, verbose_name='操作资源')
    resource_id = models.CharField(max_length=50, null=True, blank=True, verbose_name='资源ID')
    ip_address = models.GenericIPAddressField(null=True, blank=True, verbose_name='IP地址')
    user_agent = models.CharField(max_length=200, null=True, blank=True, verbose_name='用户代理')
    details = models.TextField(null=True, blank=True, verbose_name='操作详情')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    
    class Meta:
        verbose_name = '系统日志'
        verbose_name_plural = '系统日志'
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.user}: {self.action} {self.resource}'


class SystemConfig(models.Model):
    """系统配置"""
    key = models.CharField(max_length=50, unique=True, verbose_name='配置键')
    value = models.TextField(verbose_name='配置值')
    description = models.CharField(max_length=200, null=True, blank=True, verbose_name='配置描述')
    is_active = models.BooleanField(default=True, verbose_name='是否激活')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='更新时间')
    
    class Meta:
        verbose_name = '系统配置'
        verbose_name_plural = '系统配置'
    
    def __str__(self):
        return self.key
