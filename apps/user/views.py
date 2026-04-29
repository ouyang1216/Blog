# apps/user/views.py
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken
from apps.user.models import User, UserFollow, Notification
from apps.user.serializers import UserSerializer, UserRegisterSerializer, UserLoginSerializer, UserFollowSerializer, UserFollowCreateSerializer, NotificationSerializer
from apps.system.models import SystemLog
from ratelimit.decorators import ratelimit
from apps.user.permissions import IsOwnerOrAdmin, IsAdminOrReadOnly


class UserViewSet(viewsets.ModelViewSet):
    """用户视图集"""
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [IsOwnerOrAdmin]
    
    def get_permissions(self):
        """根据不同的操作设置不同的权限"""
        if self.action in ['register', 'login', 'list', 'retrieve']:
            return []
        return super().get_permissions()
    
    @action(detail=False, methods=['post'])
    def register(self, request):
        """用户注册"""
        serializer = UserRegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            # 生成JWT token
            refresh = RefreshToken.for_user(user)
            return Response({
                'user': UserSerializer(user).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh)
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['post'])
    def login(self, request):
        """用户登录"""
        serializer = UserLoginSerializer(data=request.data)
        if serializer.is_valid():
            username = serializer.validated_data['username']
            password = serializer.validated_data['password']
            user = authenticate(username=username, password=password)
            if user:
                # 记录登录日志
                SystemLog.objects.create(
                    user=user,
                    action='login',
                    resource='user',
                    resource_id=str(user.id),
                    ip_address=request.META.get('REMOTE_ADDR'),
                    user_agent=request.META.get('HTTP_USER_AGENT'),
                    details=f'用户 {user.username} 登录成功'
                )
                # 生成JWT token
                refresh = RefreshToken.for_user(user)
                return Response({
                    'user': UserSerializer(user).data,
                    'access': str(refresh.access_token),
                    'refresh': str(refresh)
                })
            # 记录登录失败日志
            SystemLog.objects.create(
                action='login',
                resource='user',
                ip_address=request.META.get('REMOTE_ADDR'),
                user_agent=request.META.get('HTTP_USER_AGENT'),
                details=f'用户 {username} 登录失败'
            )
            return Response({'error': '用户名或密码错误'}, status=status.HTTP_401_UNAUTHORIZED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['get'])
    def me(self, request):
        """获取当前用户信息"""
        user = request.user
        serializer = UserSerializer(user)
        return Response(serializer.data)
    
    @action(detail=False, methods=['post'])
    def refresh(self, request):
        """刷新JWT令牌"""
        from rest_framework_simplejwt.serializers import TokenRefreshSerializer
        serializer = TokenRefreshSerializer(data=request.data)
        if serializer.is_valid():
            return Response(serializer.validated_data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    def update(self, request, *args, **kwargs):
        """更新用户信息"""
        instance = self.get_object()
        # 只有用户自己或管理员可以更新用户信息
        if instance != request.user and not request.user.is_staff:
            return Response({'error': '没有权限更新此用户信息'}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)
    
    def destroy(self, request, *args, **kwargs):
        """删除用户"""
        instance = self.get_object()
        # 只有用户自己或管理员可以删除用户
        if instance != request.user and not request.user.is_staff:
            return Response({'error': '没有权限删除此用户'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)
    
    @action(detail=False, methods=['post'])
    def logout(self, request):
        """用户退出登录"""
        # 记录退出登录日志
        SystemLog.objects.create(
            user=request.user,
            action='logout',
            resource='user',
            resource_id=str(request.user.id),
            ip_address=request.META.get('REMOTE_ADDR'),
            user_agent=request.META.get('HTTP_USER_AGENT'),
            details=f'用户 {request.user.username} 退出登录'
        )
        return Response({'message': '退出登录成功'}, status=status.HTTP_200_OK)
    
    @action(detail=False, methods=['post'])
    def follow(self, request):
        """关注用户"""
        serializer = UserFollowCreateSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            try:
                follow = serializer.save()
                # 创建关注通知
                Notification.objects.create(
                    user=follow.following,
                    actor=request.user,
                    type='follow',
                    content=f'{request.user.username} 关注了你'
                )
                # 记录关注日志
                SystemLog.objects.create(
                    user=request.user,
                    action='follow',
                    resource='user',
                    resource_id=str(follow.following.id),
                    ip_address=request.META.get('REMOTE_ADDR'),
                    user_agent=request.META.get('HTTP_USER_AGENT'),
                    details=f'用户 {request.user.username} 关注了 {follow.following.username}'
                )
                return Response(UserFollowSerializer(follow).data, status=status.HTTP_201_CREATED)
            except Exception as e:
                return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['post'])
    def unfollow(self, request):
        """取消关注"""
        following_id = request.data.get('following_id')
        if not following_id:
            return Response({'error': '缺少following_id参数'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            follow = UserFollow.objects.get(follower=request.user, following_id=following_id)
            follow.delete()
            # 记录取消关注日志
            SystemLog.objects.create(
                user=request.user,
                action='unfollow',
                resource='user',
                resource_id=following_id,
                ip_address=request.META.get('REMOTE_ADDR'),
                user_agent=request.META.get('HTTP_USER_AGENT'),
                details=f'用户 {request.user.username} 取消关注了 {follow.following.username}'
            )
            return Response({'message': '取消关注成功'}, status=status.HTTP_200_OK)
        except UserFollow.DoesNotExist:
            return Response({'error': '关注关系不存在'}, status=status.HTTP_404_NOT_FOUND)
    
    @action(detail=False, methods=['get'])
    def following(self, request):
        """获取关注列表"""
        follows = UserFollow.objects.filter(follower=request.user)
        serializer = UserFollowSerializer(follows, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def followers(self, request):
        """获取粉丝列表"""
        follows = UserFollow.objects.filter(following=request.user)
        serializer = UserFollowSerializer(follows, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def notifications(self, request):
        """获取通知列表"""
        notifications = Notification.objects.filter(user=request.user).order_by('-created_at')
        serializer = NotificationSerializer(notifications, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['post'])
    def mark_notification_read(self, request):
        """标记通知为已读"""
        notification_id = request.data.get('notification_id')
        if not notification_id:
            return Response({'error': '缺少notification_id参数'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            notification = Notification.objects.get(id=notification_id, user=request.user)
            notification.is_read = True
            notification.save()
            return Response({'message': '标记成功'}, status=status.HTTP_200_OK)
        except Notification.DoesNotExist:
            return Response({'error': '通知不存在'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        """标记所有通知为已读"""
        count = Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({'message': f'已标记 {count} 条通知为已读'}, status=status.HTTP_200_OK)
