from django.db import models
from django.utils import timezone
import os
import datetime


class Backup(models.Model):
    """备份模型"""
    STATUS_CHOICES = (
        ('pending', '待处理'),
        ('success', '成功'),
        ('failed', '失败'),
    )
    
    name = models.CharField(max_length=100, verbose_name='备份名称')
    file_path = models.CharField(max_length=255, verbose_name='备份文件路径')
    file_size = models.BigIntegerField(verbose_name='文件大小（字节）')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', verbose_name='状态')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    completed_at = models.DateTimeField(null=True, blank=True, verbose_name='完成时间')
    
    class Meta:
        verbose_name = '备份'
        verbose_name_plural = '备份'
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.name} - {self.get_status_display()}'


class MigrationRecord(models.Model):
    """迁移记录模型"""
    STATUS_CHOICES = (
        ('pending', '待处理'),
        ('success', '成功'),
        ('failed', '失败'),
    )
    
    source = models.CharField(max_length=255, verbose_name='源系统')
    source_version = models.CharField(max_length=50, verbose_name='源系统版本')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', verbose_name='状态')
    imported_articles = models.IntegerField(default=0, verbose_name='导入文章数')
    imported_comments = models.IntegerField(default=0, verbose_name='导入评论数')
    imported_users = models.IntegerField(default=0, verbose_name='导入用户数')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    completed_at = models.DateTimeField(null=True, blank=True, verbose_name='完成时间')
    
    class Meta:
        verbose_name = '迁移记录'
        verbose_name_plural = '迁移记录'
        ordering = ['-created_at']
    
    def __str__(self):
        return f'{self.source} - {self.get_status_display()}'
