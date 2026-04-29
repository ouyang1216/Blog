# apps/comment/views.py
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from django_filters.rest_framework import DjangoFilterBackend
from apps.comment.models import Comment
from apps.comment.serializers import CommentSerializer, CommentCreateSerializer
from apps.comment.tasks import send_comment_notification_email


class CommentViewSet(viewsets.ModelViewSet):
    """评论视图集"""
    queryset = Comment.objects.all()
    serializer_class = CommentSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['article', 'user', 'parent', 'is_approved']
    
    def get_serializer_class(self):
        """根据不同的操作选择不同的序列化器"""
        if self.action == 'create':
            return CommentCreateSerializer
        return CommentSerializer
    
    def get_serializer_context(self):
        """传递上下文给序列化器"""
        context = super().get_serializer_context()
        context['request'] = self.request
        return context
    
    def create(self, request, *args, **kwargs):
        """创建评论"""
        response = super().create(request, *args, **kwargs)
        
        # 获取创建的评论ID
        comment_id = response.data['id']
        
        # 暂时注释掉邮件通知功能，避免依赖 Celery 和 Redis
        # send_comment_notification_email.delay(comment_id)
        
        return response
    
    def destroy(self, request, *args, **kwargs):
        """删除评论"""
        instance = self.get_object()
        # 只有评论作者或管理员可以删除评论
        if instance.user != request.user and not request.user.is_staff:
            return Response({'error': '没有权限删除此评论'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)
    
    @action(detail=False, methods=['get'])
    def by_article(self, request):
        """按文章查询评论"""
        article_id = request.query_params.get('article_id')
        if not article_id:
            return Response({'error': '缺少article_id参数'}, status=status.HTTP_400_BAD_REQUEST)
        
        # 获取该文章的顶级评论（没有父评论的评论）
        comments = Comment.objects.filter(article_id=article_id, parent__isnull=True)
        serializer = CommentSerializer(comments, many=True, context={'request': request})
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def toggle_like(self, request, pk=None):
        """切换评论点赞状态"""
        comment = self.get_object()
        comment.likes += 1
        comment.save()
        return Response({'likes': comment.likes})
