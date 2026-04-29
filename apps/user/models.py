# apps/user/models.py
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """自定义用户模型"""
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True, verbose_name='头像')
    bio = models.TextField(max_length=500, null=True, blank=True, verbose_name='个人简介')
    website = models.URLField(null=True, blank=True, verbose_name='个人网站')
    
    class Meta:
        verbose_name = '用户'
        verbose_name_plural = '用户'


class UserFollow(models.Model):
    """用户关注关系"""
    follower = models.ForeignKey(User, on_delete=models.CASCADE, related_name='following', verbose_name='关注者')
    following = models.ForeignKey(User, on_delete=models.CASCADE, related_name='followers', verbose_name='被关注者')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='关注时间')
    
    class Meta:
        verbose_name = '用户关注'
        verbose_name_plural = '用户关注'
        unique_together = ('follower', 'following')  # 确保用户不能重复关注同一用户
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.follower.username} 关注了 {self.following.username}'


class Notification(models.Model):
    """通知模型"""
    NOTIFICATION_TYPES = (
        ('comment', '评论'),
        ('like', '点赞'),
        ('collect', '收藏'),
        ('follow', '关注'),
        ('system', '系统通知'),
    )
    
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications', verbose_name='接收用户')
    actor = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, verbose_name='操作用户')
    type = models.CharField(max_length=20, choices=NOTIFICATION_TYPES, verbose_name='通知类型')
    content = models.TextField(verbose_name='通知内容')
    is_read = models.BooleanField(default=False, verbose_name='是否已读')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    
    class Meta:
        verbose_name = '通知'
        verbose_name_plural = '通知'
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.user.username} 的 {self.get_type_display()} 通知'

