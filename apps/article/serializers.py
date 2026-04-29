# apps/article/serializers.py
from django.utils import timezone
from rest_framework import serializers
from apps.article.models import Article, Category, Tag, ArticleVersion, ArticleDraft, ArticleCollection
from apps.user.serializers import UserSerializer


class CategorySerializer(serializers.ModelSerializer):
    """分类序列化器"""
    article_count = serializers.SerializerMethodField()
    
    def get_article_count(self, obj):
        """获取分类下的文章数量"""
        return obj.article_set.filter(is_published=True).count()
    
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'created_at', 'updated_at', 'article_count']


class TagSerializer(serializers.ModelSerializer):
    """标签序列化器"""
    class Meta:
        model = Tag
        fields = ['id', 'name', 'slug', 'created_at']


class ArticleSerializer(serializers.ModelSerializer):
    """文章序列化器"""
    author = UserSerializer(read_only=True)
    category = CategorySerializer(read_only=True)
    tags = TagSerializer(read_only=True, many=True)
    collect_count = serializers.SerializerMethodField()
    comment_count = serializers.SerializerMethodField()
    is_collected = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()

    def get_collect_count(self, obj):
        return obj.collections.count()

    def get_comment_count(self, obj):
        return obj.comments.count()

    def get_is_collected(self, obj):
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            return obj.collections.filter(user=request.user).exists()
        return False

    def get_is_liked(self, obj):
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            return obj.article_likes.filter(user=request.user).exists()
        return False

    class Meta:
        model = Article
        fields = [
            'id', 'title', 'slug', 'content', 'excerpt', 'cover',
            'author', 'category', 'tags', 'views', 'likes',
            'collect_count', 'comment_count', 'is_collected', 'is_liked',
            'is_published', 'published_at', 'created_at', 'updated_at'
        ]


class ArticleCreateSerializer(serializers.ModelSerializer):
    """文章创建序列化器"""
    title = serializers.CharField(required=True, max_length=200)
    slug = serializers.SlugField(required=True, max_length=200, allow_unicode=True)
    content = serializers.CharField(required=True)
    excerpt = serializers.CharField(required=False, max_length=500)
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all(), required=True)
    tags = serializers.PrimaryKeyRelatedField(queryset=Tag.objects.all(), many=True, required=False)
    
    class Meta:
        model = Article
        fields = [
            'title', 'slug', 'content', 'excerpt', 'cover', 
            'category', 'tags', 'is_published', 'published_at'
        ]
    
    def create(self, validated_data):
        """创建文章"""
        validated_data['author'] = self.context['request'].user
        if validated_data.get('is_published') and not validated_data.get('published_at'):
            validated_data['published_at'] = timezone.now()
        if not validated_data.get('excerpt') and validated_data.get('content'):
            content = validated_data['content']
            import re
            text = re.sub(r'<[^>]+>', '', content)
            validated_data['excerpt'] = text[:197] + '...' if len(text) > 197 else text
        # 保证 slug 唯一
        slug = validated_data.get('slug', '')
        if slug and Article.objects.filter(slug=slug).exists():
            import uuid
            validated_data['slug'] = f'{slug}-{uuid.uuid4().hex[:6]}'
        return super().create(validated_data)


class ArticleUpdateSerializer(serializers.ModelSerializer):
    """文章更新序列化器"""
    title = serializers.CharField(required=True, max_length=200)
    slug = serializers.SlugField(required=True, max_length=200, allow_unicode=True)
    content = serializers.CharField(required=True)
    excerpt = serializers.CharField(required=False, max_length=500)
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all(), required=True)
    tags = serializers.PrimaryKeyRelatedField(queryset=Tag.objects.all(), many=True, required=False)
    cover_clear = serializers.BooleanField(required=False, default=False, write_only=True)

    class Meta:
        model = Article
        fields = [
            'title', 'slug', 'content', 'excerpt', 'cover',
            'category', 'tags', 'is_published', 'published_at', 'cover_clear'
        ]

    def update(self, instance, validated_data):
        if validated_data.pop('cover_clear', False):
            instance.cover.delete(save=False)
            instance.cover = None
        slug = validated_data.get('slug', '')
        if slug and Article.objects.filter(slug=slug).exclude(pk=instance.pk).exists():
            import uuid
            validated_data['slug'] = f'{slug}-{uuid.uuid4().hex[:6]}'
        return super().update(instance, validated_data)


class ArticleVersionSerializer(serializers.ModelSerializer):
    """文章版本序列化器"""
    author = UserSerializer(read_only=True)
    article = ArticleSerializer(read_only=True)
    
    class Meta:
        model = ArticleVersion
        fields = ['id', 'article', 'title', 'content', 'excerpt', 'author', 'created_at', 'version_number']


class ArticleDraftSerializer(serializers.ModelSerializer):
    """文章草稿序列化器"""
    user = UserSerializer(read_only=True)
    category = CategorySerializer(read_only=True)
    tags = TagSerializer(read_only=True, many=True)
    
    class Meta:
        model = ArticleDraft
        fields = ['id', 'user', 'title', 'content', 'excerpt', 'category', 'tags', 'created_at', 'updated_at']


class ArticleDraftCreateSerializer(serializers.ModelSerializer):
    """创建文章草稿序列化器"""
    title = serializers.CharField(required=True, max_length=200)
    content = serializers.CharField(required=True)
    excerpt = serializers.CharField(required=False, max_length=500)
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all(), required=False)
    tags = serializers.PrimaryKeyRelatedField(queryset=Tag.objects.all(), many=True, required=False)

    class Meta:
        model = ArticleDraft
        fields = ['title', 'content', 'excerpt', 'category', 'tags']

    def create(self, validated_data):
        """创建草稿"""
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class ArticleCollectionSerializer(serializers.ModelSerializer):
    """文章收藏序列化器"""
    article = ArticleSerializer(read_only=True)

    class Meta:
        model = ArticleCollection
        fields = ['id', 'article', 'created_at']

