# apps/system/serializers.py
from rest_framework import serializers
from apps.system.models import SystemLog, SystemConfig
from apps.user.serializers import UserSerializer


class SystemLogSerializer(serializers.ModelSerializer):
    """系统日志序列化器"""
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = SystemLog
        fields = [
            'id', 'user', 'action', 'resource', 'resource_id', 
            'ip_address', 'user_agent', 'details', 'created_at'
        ]


class SystemConfigSerializer(serializers.ModelSerializer):
    """系统配置序列化器"""
    class Meta:
        model = SystemConfig
        fields = [
            'id', 'key', 'value', 'description', 'is_active', 
            'created_at', 'updated_at'
        ]
