# apps/comment/serializers.py
from rest_framework import serializers
from apps.comment.models import Comment
from apps.user.serializers import UserSerializer
from apps.article.serializers import ArticleSerializer
from apps.article.models import Article


class CommentSerializer(serializers.ModelSerializer):
    """评论序列化器"""
    user = UserSerializer(read_only=True)
    article = ArticleSerializer(read_only=True)
    parent = serializers.SerializerMethodField()
    replies = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = [
            'id', 'content', 'user', 'article', 'parent', 'replies',
            'likes', 'is_approved', 'created_at', 'updated_at'
        ]

    def get_parent(self, obj):
        """获取父评论"""
        if obj.parent:
            depth = self.context.get('_depth', 0)
            if depth >= 2:
                return {'id': obj.parent.id, 'content': obj.parent.content}
            ctx = {**self.context, '_depth': depth + 1}
            return CommentSerializer(obj.parent, context=ctx).data
        return None

    def get_replies(self, obj):
        """获取回复"""
        depth = self.context.get('_depth', 0)
        if depth >= 2:
            return []
        replies = obj.replies.all()
        ctx = {**self.context, '_depth': depth + 1}
        return CommentSerializer(replies, many=True, context=ctx).data


class CommentCreateSerializer(serializers.ModelSerializer):
    """评论创建序列化器"""
    article = serializers.PrimaryKeyRelatedField(queryset=Article.objects.all())
    parent = serializers.PrimaryKeyRelatedField(queryset=Comment.objects.all(), required=False, allow_null=True)
    user = UserSerializer(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'content', 'article', 'parent', 'user', 'created_at']

    def create(self, validated_data):
        """创建评论"""
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)
