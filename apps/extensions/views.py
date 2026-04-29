from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.extensions.models import Plugin, Integration
from apps.extensions.serializers import (
    PluginSerializer, PluginCreateSerializer,
    IntegrationSerializer, IntegrationCreateSerializer
)


class PluginViewSet(viewsets.ModelViewSet):
    """插件视图集"""
    queryset = Plugin.objects.all()
    serializer_class = PluginSerializer
    
    def get_serializer_class(self):
        if self.action == 'create':
            return PluginCreateSerializer
        return PluginSerializer
    
    @action(detail=True, methods=['post'])
    def enable(self, request, pk=None):
        """启用插件"""
        plugin = self.get_object()
        plugin.status = 'enabled'
        plugin.save()
        return Response({'status': 'success', 'message': '插件已启用'})
    
    @action(detail=True, methods=['post'])
    def disable(self, request, pk=None):
        """禁用插件"""
        plugin = self.get_object()
        plugin.status = 'disabled'
        plugin.save()
        return Response({'status': 'success', 'message': '插件已禁用'})


class IntegrationViewSet(viewsets.ModelViewSet):
    """第三方服务集成视图集"""
    queryset = Integration.objects.all()
    serializer_class = IntegrationSerializer
    
    def get_serializer_class(self):
        if self.action == 'create':
            return IntegrationCreateSerializer
        return IntegrationSerializer
    
    @action(detail=True, methods=['post'])
    def enable(self, request, pk=None):
        """启用集成"""
        integration = self.get_object()
        integration.status = 'enabled'
        integration.save()
        return Response({'status': 'success', 'message': '集成已启用'})
    
    @action(detail=True, methods=['post'])
    def disable(self, request, pk=None):
        """禁用集成"""
        integration = self.get_object()
        integration.status = 'disabled'
        integration.save()
        return Response({'status': 'success', 'message': '集成已禁用'})
