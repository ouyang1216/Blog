# apps/user/permissions.py
from rest_framework import permissions


class IsOwnerOrAdmin(permissions.BasePermission):
    """只有资源所有者或管理员可以访问"""
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return request.user and request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if request.user.is_staff:
            return True
        if hasattr(obj, 'user'):
            return obj.user == request.user
        elif hasattr(obj, 'author'):
            return obj.author == request.user
        return False


class IsAdminOrReadOnly(permissions.BasePermission):
    """管理员可以修改，其他用户只能读取"""
    def has_permission(self, request, view):
        # 所有用户可以读取
        if request.method in permissions.SAFE_METHODS:
            return True
        # 只有管理员可以修改
        return request.user.is_staff


class IsAuthenticatedOrReadOnly(permissions.BasePermission):
    """认证用户可以修改，未认证用户只能读取"""
    def has_permission(self, request, view):
        # 所有用户可以读取
        if request.method in permissions.SAFE_METHODS:
            return True
        # 只有认证用户可以修改
        return request.user.is_authenticated
