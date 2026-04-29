# apps/comment/models.py
from django.db import models
from apps.user.models import User
from apps.article.models import Article


class Comment(models.Model):
    """评论模型"""
    content = models.TextField(verbose_name='评论内容')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='comments', verbose_name='评论用户')
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name='comments', verbose_name='评论文章')
    parent = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='replies', verbose_name='父评论')
    likes = models.PositiveIntegerField(default=0, verbose_name='点赞数')
    is_approved = models.BooleanField(default=True, verbose_name='是否通过审核')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='更新时间')
    
    class Meta:
        verbose_name = '评论'
        verbose_name_plural = '评论'
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.user.username}: {self.content[:50]}'
