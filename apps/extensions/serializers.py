from rest_framework import serializers
from apps.extensions.models import Plugin, Integration


class PluginSerializer(serializers.ModelSerializer):
    """插件序列化器"""
    class Meta:
        model = Plugin
        fields = '__all__'


class PluginCreateSerializer(serializers.ModelSerializer):
    """插件创建序列化器"""
    class Meta:
        model = Plugin
        fields = ['name', 'slug', 'description', 'version', 'author']


class IntegrationSerializer(serializers.ModelSerializer):
    """第三方服务集成序列化器"""
    class Meta:
        model = Integration
        fields = '__all__'


class IntegrationCreateSerializer(serializers.ModelSerializer):
    """第三方服务集成创建序列化器"""
    class Meta:
        model = Integration
        fields = ['name', 'slug', 'description', 'api_key', 'api_secret', 'config']
