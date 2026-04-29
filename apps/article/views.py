# apps/article/views.py
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from django.core.cache import cache
from django.db import models
from django.utils import timezone
from apps.article.models import Article, Category, Tag, ArticleVersion, ArticleDraft, ArticleCollection, ArticleLike
from apps.user.models import UserFollow, User, Notification
from apps.article.serializers import (
    ArticleSerializer, ArticleCreateSerializer, ArticleUpdateSerializer,
    CategorySerializer, TagSerializer, ArticleVersionSerializer, ArticleDraftSerializer, ArticleDraftCreateSerializer,
    ArticleCollectionSerializer
)
from apps.system.models import SystemLog
from apps.user.permissions import IsOwnerOrAdmin, IsAdminOrReadOnly

# 尝试导入Elasticsearch相关模块，失败时优雅降级
try:
    from django_elasticsearch_dsl.search import Search
    from apps.article.documents import ArticleDocument
    ELASTICSEARCH_AVAILABLE = True
except Exception:
    ELASTICSEARCH_AVAILABLE = False


class CategoryViewSet(viewsets.ModelViewSet):
    """分类视图集"""
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['slug']
    search_fields = ['name', 'description']
    ordering_fields = ['created_at', 'name']


class TagViewSet(viewsets.ModelViewSet):
    """标签视图集"""
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter]
    filterset_fields = ['slug']
    search_fields = ['name']


class ArticleViewSet(viewsets.ModelViewSet):
    """文章视图集"""
    queryset = Article.objects.select_related('author', 'category').prefetch_related('tags')
    serializer_class = ArticleSerializer
    permission_classes = [IsOwnerOrAdmin]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['category', 'category__slug', 'tags', 'is_published', 'author']
    search_fields = ['title', 'content', 'excerpt']
    ordering_fields = ['published_at', 'created_at', 'views', 'likes']
    
    def get_permissions(self):
        """根据不同的操作设置不同的权限"""
        if self.action in ['list', 'retrieve', 'popular', 'search', 'search_suggestions', 'aggregate_by_category', 'aggregate_by_tag', 'aggregate_by_author', 'recommended', 'increase_views']:
            return []
        return super().get_permissions()
    
    def list(self, request, *args, **kwargs):
        """获取文章列表，带缓存"""
        # 构建缓存键，包含版本号用于批量失效
        version = cache.get('articles_cache_version', 1)
        cache_key = f"articles_list_v{version}_{request.query_params.urlencode()}"

        try:
            cached_data = cache.get(cache_key)
            if cached_data:
                return Response(cached_data)
        except Exception:
            pass

        response = super().list(request, *args, **kwargs)

        try:
            cache.set(cache_key, response.data, 300)
        except Exception:
            pass

        return response

    @staticmethod
    def _bump_cache_version():
        """递增缓存版本号，使所有文章列表缓存失效"""
        try:
            v = cache.get('articles_cache_version', 1)
            cache.set('articles_cache_version', v + 1, 86400)
        except Exception:
            pass
    
    @action(detail=False, methods=['get'])
    def popular(self, request):
        """获取热门文章，带缓存"""
        # 构建缓存键
        cache_key = "articles_popular"
        
        # 尝试从缓存获取
        cached_data = cache.get(cache_key)
        if cached_data:
            return Response(cached_data)
        
        # 获取热门文章（按浏览量排序）
        popular_articles = Article.objects.filter(is_published=True).select_related('author', 'category').prefetch_related('tags').order_by('-views')[:10]
        serializer = ArticleSerializer(popular_articles, many=True, context={'request': request})
        
        # 缓存结果，有效期10分钟
        cache.set(cache_key, serializer.data, 600)
        
        return Response(serializer.data)
    
    def get_serializer_class(self):
        """根据不同的操作选择不同的序列化器"""
        if self.action == 'create':
            return ArticleCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return ArticleUpdateSerializer
        return ArticleSerializer
    
    def get_serializer_context(self):
        """传递上下文给序列化器"""
        context = super().get_serializer_context()
        context['request'] = self.request
        return context
    
    def create(self, request, *args, **kwargs):
        """创建文章"""
        # 先获取创建的文章实例
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        article = serializer.save()
        
        # 记录创建日志
        SystemLog.objects.create(
            user=request.user,
            action='create',
            resource='article',
            resource_id=str(article.id),
            ip_address=request.META.get('REMOTE_ADDR'),
            user_agent=request.META.get('HTTP_USER_AGENT'),
            details=f'用户 {request.user.username} 创建了文章 {article.title}'
        )
        
        # 创建文章版本
        ArticleVersion.objects.create(
            article=article,
            title=article.title,
            content=article.content,
            excerpt=article.excerpt,
            author=request.user,
            version_number=1
        )
        
        # 清除文章列表缓存
        self._bump_cache_version()
        # 返回响应
        serializer = ArticleSerializer(article, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    def update(self, request, *args, **kwargs):
        """更新文章"""
        instance = self.get_object()
        # 只有作者或管理员可以更新文章
        if instance.author != request.user and not request.user.is_staff:
            return Response({'error': '没有权限更新此文章'}, status=status.HTTP_403_FORBIDDEN)
        response = super().update(request, *args, **kwargs)
        # 记录更新日志
        SystemLog.objects.create(
            user=request.user,
            action='update',
            resource='article',
            resource_id=str(instance.id),
            ip_address=request.META.get('REMOTE_ADDR'),
            user_agent=request.META.get('HTTP_USER_AGENT'),
            details=f'用户 {request.user.username} 更新了文章 {instance.title}'
        )
        
        # 创建新的文章版本
        article = self.get_object()
        # 获取当前最大版本号
        latest_version = ArticleVersion.objects.filter(article=article).order_by('-version_number').first()
        version_number = latest_version.version_number + 1 if latest_version else 1
        ArticleVersion.objects.create(
            article=article,
            title=article.title,
            content=article.content,
            excerpt=article.excerpt,
            author=request.user,
            version_number=version_number
        )
        
        self._bump_cache_version()
        return response

    def destroy(self, request, *args, **kwargs):
        """删除文章"""
        instance = self.get_object()
        # 只有作者或管理员可以删除文章
        if instance.author != request.user and not request.user.is_staff:
            return Response({'error': '没有权限删除此文章'}, status=status.HTTP_403_FORBIDDEN)
        # 记录删除日志
        SystemLog.objects.create(
            user=request.user,
            action='delete',
            resource='article',
            resource_id=str(instance.id),
            ip_address=request.META.get('REMOTE_ADDR'),
            user_agent=request.META.get('HTTP_USER_AGENT'),
            details=f'用户 {request.user.username} 删除了文章 {instance.title}'
        )
        self._bump_cache_version()
        return super().destroy(request, *args, **kwargs)
    
    @action(detail=True, methods=['post'])
    def increase_views(self, request, pk=None):
        """增加文章浏览量"""
        article = self.get_object()
        article.views += 1
        article.save()
        return Response({'views': article.views})
    
    @action(detail=True, methods=['post'])
    def toggle_like(self, request, pk=None):
        """切换文章点赞状态"""
        article = self.get_object()
        user = request.user

        if not user.is_authenticated:
            return Response({'error': '请先登录'}, status=status.HTTP_401_UNAUTHORIZED)

        like, created = ArticleLike.objects.get_or_create(user=user, article=article)
        if not created:
            like.delete()
            article.likes = max(0, article.likes - 1)
            article.save()
            return Response({'liked': False, 'likes': article.likes, 'message': '取消点赞成功'})
        article.likes += 1
        article.save()
        # 通知文章作者
        if article.author != user:
            Notification.objects.create(
                user=article.author,
                actor=user,
                type='like',
                content=f'{user.username} 点赞了你的文章《{article.title}》'
            )
        return Response({'liked': True, 'likes': article.likes, 'message': '点赞成功'}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'])
    def my_likes(self, request):
        """获取当前用户点赞的文章"""
        if not request.user.is_authenticated:
            return Response({'error': '请先登录'}, status=status.HTTP_401_UNAUTHORIZED)

        likes = ArticleLike.objects.filter(user=request.user).select_related('article__author', 'article__category').prefetch_related('article__tags')
        articles = [like.article for like in likes]
        serializer = ArticleSerializer(articles, many=True, context={'request': request})
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def search(self, request):
        """搜索文章，优先使用Elasticsearch，不可用时降级到Django ORM"""
        query = request.query_params.get('q', '')
        category = request.query_params.get('category', None)
        tag = request.query_params.get('tag', None)
        author = request.query_params.get('author', None)
        min_date = request.query_params.get('min_date', None)
        max_date = request.query_params.get('max_date', None)
        
        if not query:
            return Response({'error': '缺少搜索关键词'}, status=status.HTTP_400_BAD_REQUEST)
        
        # 构建缓存键
        cache_key = f"article_search_{query}_{category or ''}_{tag or ''}_{author or ''}_{min_date or ''}_{max_date or ''}"
        
        # 尝试从缓存获取
        cached_data = cache.get(cache_key)
        if cached_data:
            return Response(cached_data)
        
        try:
            if ELASTICSEARCH_AVAILABLE:
                # 使用Elasticsearch搜索
                search = ArticleDocument.search().query(
                    'multi_match',
                    query=query,
                    fields=['title', 'content', 'excerpt'],
                    fuzziness='auto'
                )
                
                # 添加过滤条件
                if category:
                    search = search.query('match', category__name=category)
                if tag:
                    search = search.query('match', tags__name=tag)
                if author:
                    search = search.query('match', author__username=author)
                if min_date:
                    search = search.filter('range', published_at={'gte': min_date})
                if max_date:
                    search = search.filter('range', published_at={'lte': max_date})
                
                # 执行搜索
                response = search.execute()
                
                # 转换结果
                articles = [hit.instance for hit in response.hits]
            else:
                # 降级到Django ORM搜索
                articles = Article.objects.filter(
                    models.Q(title__icontains=query) |
                    models.Q(content__icontains=query) |
                    models.Q(excerpt__icontains=query)
                )
                
                # 添加过滤条件
                if category:
                    articles = articles.filter(category__name__icontains=category)
                if tag:
                    articles = articles.filter(tags__name__icontains=tag)
                if author:
                    articles = articles.filter(author__username__icontains=author)
                if min_date:
                    articles = articles.filter(published_at__gte=min_date)
                if max_date:
                    articles = articles.filter(published_at__lte=max_date)
                
                articles = articles.select_related('author', 'category').prefetch_related('tags')
            
            # 序列化结果
            serializer = ArticleSerializer(articles, many=True, context={'request': request})
            
            # 缓存结果，有效期10分钟
            cache.set(cache_key, serializer.data, 600)
            
            return Response(serializer.data)
        except Exception as e:
            # 发生错误时降级到Django ORM搜索
            articles = Article.objects.filter(
                models.Q(title__icontains=query) |
                models.Q(content__icontains=query) |
                models.Q(excerpt__icontains=query)
            )
            
            # 添加过滤条件
            if category:
                articles = articles.filter(category__name__icontains=category)
            if tag:
                articles = articles.filter(tags__name__icontains=tag)
            if author:
                articles = articles.filter(author__username__icontains=author)
            if min_date:
                articles = articles.filter(published_at__gte=min_date)
            if max_date:
                articles = articles.filter(published_at__lte=max_date)
            
            articles = articles.select_related('author', 'category').prefetch_related('tags')
            
            serializer = ArticleSerializer(articles, many=True, context={'request': request})
            return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def search_suggestions(self, request):
        """获取搜索建议"""
        query = request.query_params.get('q', '')
        
        if not query:
            return Response([], status=status.HTTP_200_OK)
        
        # 构建缓存键
        cache_key = f"search_suggestions_{query}"
        
        # 尝试从缓存获取
        cached_data = cache.get(cache_key)
        if cached_data:
            return Response(cached_data)
        
        # 从文章标题、标签、分类中获取建议
        suggestions = []
        
        # 从文章标题中获取建议
        title_suggestions = Article.objects.filter(
            title__icontains=query
        ).values_list('title', flat=True).distinct()[:5]
        suggestions.extend(title_suggestions)
        
        # 从标签中获取建议
        tag_suggestions = Tag.objects.filter(
            name__icontains=query
        ).values_list('name', flat=True).distinct()[:5]
        suggestions.extend([f'标签: {tag}' for tag in tag_suggestions])
        
        # 从分类中获取建议
        category_suggestions = Category.objects.filter(
            name__icontains=query
        ).values_list('name', flat=True).distinct()[:5]
        suggestions.extend([f'分类: {category}' for category in category_suggestions])
        
        # 从作者中获取建议
        author_suggestions = User.objects.filter(
            username__icontains=query
        ).values_list('username', flat=True).distinct()[:5]
        suggestions.extend([f'作者: {author}' for author in author_suggestions])
        
        # 去重并限制数量
        suggestions = list(set(suggestions))[:10]
        
        # 缓存结果，有效期1小时
        cache.set(cache_key, suggestions, 3600)
        
        return Response(suggestions)
    
    @action(detail=False, methods=['get'])
    def aggregate_by_category(self, request):
        """按分类聚合文章"""
        # 构建缓存键
        cache_key = "aggregate_by_category"
        
        # 尝试从缓存获取
        cached_data = cache.get(cache_key)
        if cached_data:
            return Response(cached_data)
        
        # 按分类聚合文章数量
        categories = Category.objects.annotate(
            article_count=models.Count('article')
        ).filter(article_count__gt=0).order_by('-article_count')
        
        # 序列化结果
        result = []
        for category in categories:
            result.append({
                'id': category.id,
                'name': category.name,
                'slug': category.slug,
                'article_count': category.article_count
            })
        
        # 缓存结果，有效期1小时
        cache.set(cache_key, result, 3600)
        
        return Response(result)
    
    @action(detail=False, methods=['get'])
    def aggregate_by_tag(self, request):
        """按标签聚合文章"""
        # 构建缓存键
        cache_key = "aggregate_by_tag"
        
        # 尝试从缓存获取
        cached_data = cache.get(cache_key)
        if cached_data:
            return Response(cached_data)
        
        # 按标签聚合文章数量
        tags = Tag.objects.annotate(
            article_count=models.Count('article')
        ).filter(article_count__gt=0).order_by('-article_count')[:20]  # 只返回前20个标签
        
        # 序列化结果
        result = []
        for tag in tags:
            result.append({
                'id': tag.id,
                'name': tag.name,
                'slug': tag.slug,
                'article_count': tag.article_count
            })
        
        # 缓存结果，有效期1小时
        cache.set(cache_key, result, 3600)
        
        return Response(result)
    
    @action(detail=False, methods=['get'])
    def aggregate_by_author(self, request):
        """按作者聚合文章"""
        # 构建缓存键
        cache_key = "aggregate_by_author"
        
        # 尝试从缓存获取
        cached_data = cache.get(cache_key)
        if cached_data:
            return Response(cached_data)
        
        # 按作者聚合文章数量
        authors = User.objects.annotate(
            article_count=models.Count('article')
        ).filter(article_count__gt=0).order_by('-article_count')[:20]  # 只返回前20个作者
        
        # 序列化结果
        result = []
        for author in authors:
            result.append({
                'id': author.id,
                'username': author.username,
                'avatar': author.avatar.url if author.avatar else None,
                'article_count': author.article_count
            })
        
        # 缓存结果，有效期1小时
        cache.set(cache_key, result, 3600)
        
        return Response(result)
    
    @action(detail=True, methods=['get'])
    def versions(self, request, pk=None):
        """获取文章的版本历史"""
        article = self.get_object()
        versions = ArticleVersion.objects.filter(article=article).order_by('-version_number')
        serializer = ArticleVersionSerializer(versions, many=True, context={'request': request})
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def restore_version(self, request, pk=None):
        """恢复到特定版本"""
        article = self.get_object()
        version_id = request.data.get('version_id')
        
        if not version_id:
            return Response({'error': '缺少版本ID'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            version = ArticleVersion.objects.get(id=version_id, article=article)
        except ArticleVersion.DoesNotExist:
            return Response({'error': '版本不存在'}, status=status.HTTP_404_NOT_FOUND)
        
        # 只有作者或管理员可以恢复版本
        if article.author != request.user and not request.user.is_staff:
            return Response({'error': '没有权限恢复此文章版本'}, status=status.HTTP_403_FORBIDDEN)
        
        # 恢复文章内容
        article.title = version.title
        article.content = version.content
        article.excerpt = version.excerpt
        article.save()
        
        # 创建新的版本记录
        latest_version = ArticleVersion.objects.filter(article=article).order_by('-version_number').first()
        version_number = latest_version.version_number + 1 if latest_version else 1
        ArticleVersion.objects.create(
            article=article,
            title=article.title,
            content=article.content,
            excerpt=article.excerpt,
            author=request.user,
            version_number=version_number
        )
        
        # 记录恢复日志
        SystemLog.objects.create(
            user=request.user,
            action='restore',
            resource='article',
            resource_id=str(article.id),
            ip_address=request.META.get('REMOTE_ADDR'),
            user_agent=request.META.get('HTTP_USER_AGENT'),
            details=f'用户 {request.user.username} 恢复了文章 {article.title} 到版本 {version.version_number}'
        )
        
        serializer = ArticleSerializer(article, context={'request': request})
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def recommended(self, request):
        """获取个性化推荐文章"""
        # 获取当前用户
        user = request.user
        
        # 获取用户关注的作者
        followed_users = UserFollow.objects.filter(follower=user).values_list('following_id', flat=True)
        
        # 获取用户阅读过的文章ID（这里简化处理，实际应该从阅读历史中获取）
        # 假设我们有一个阅读历史模型，这里暂时跳过
        
        # 获取推荐文章：优先展示关注作者的文章，然后是热门文章
        recommended_articles = Article.objects.filter(
            models.Q(author_id__in=followed_users) |
            models.Q(views__gt=100)
        ).exclude(author=user).distinct().select_related('author', 'category').prefetch_related('tags').order_by('-published_at')[:10]
        
        serializer = ArticleSerializer(recommended_articles, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def toggle_collect(self, request, pk=None):
        """切换文章收藏状态"""
        article = self.get_object()
        user = request.user

        if not user.is_authenticated:
            return Response({'error': '请先登录'}, status=status.HTTP_401_UNAUTHORIZED)

        collection, created = ArticleCollection.objects.get_or_create(user=user, article=article)
        if not created:
            collection.delete()
            return Response({'collected': False, 'message': '取消收藏成功'})
        # 通知文章作者
        if article.author != user:
            Notification.objects.create(
                user=article.author,
                actor=user,
                type='collect',
                content=f'{user.username} 收藏了你的文章《{article.title}》'
            )
        return Response({'collected': True, 'message': '收藏成功'}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'])
    def my_collections(self, request):
        """获取当前用户收藏的文章"""
        if not request.user.is_authenticated:
            return Response({'error': '请先登录'}, status=status.HTTP_401_UNAUTHORIZED)

        collections = ArticleCollection.objects.filter(user=request.user).select_related('article__author', 'article__category').prefetch_related('article__tags')
        articles = [c.article for c in collections]
        serializer = ArticleSerializer(articles, many=True, context={'request': request})
        return Response(serializer.data)


class ArticleDraftViewSet(viewsets.ModelViewSet):
    """文章草稿视图集"""
    queryset = ArticleDraft.objects.all()
    serializer_class = ArticleDraftSerializer
    permission_classes = [IsOwnerOrAdmin]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['user', 'category']
    ordering_fields = ['updated_at', 'created_at']
    
    def get_queryset(self):
        """只返回当前用户的草稿"""
        return ArticleDraft.objects.filter(user=self.request.user)
    
    def get_serializer_class(self):
        """根据不同的操作选择不同的序列化器"""
        if self.action in ['create', 'update', 'partial_update']:
            return ArticleDraftCreateSerializer
        return ArticleDraftSerializer
    
    def get_serializer_context(self):
        """传递上下文给序列化器"""
        context = super().get_serializer_context()
        context['request'] = self.request
        return context
    
    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        """将草稿发布为文章"""
        draft = self.get_object()
        
        # 创建文章
        article = Article.objects.create(
            title=draft.title,
            slug=draft.title.replace(' ', '-').lower(),
            content=draft.content,
            excerpt=draft.excerpt,
            author=request.user,
            category=draft.category,
            is_published=True,
            published_at=timezone.now()
        )
        
        # 添加标签
        if draft.tags.exists():
            article.tags.set(draft.tags.all())
        
        # 创建文章版本
        ArticleVersion.objects.create(
            article=article,
            title=article.title,
            content=article.content,
            excerpt=article.excerpt,
            author=request.user,
            version_number=1
        )
        
        # 记录发布日志
        SystemLog.objects.create(
            user=request.user,
            action='publish',
            resource='article',
            resource_id=str(article.id),
            ip_address=request.META.get('REMOTE_ADDR'),
            user_agent=request.META.get('HTTP_USER_AGENT'),
            details=f'用户 {request.user.username} 将草稿发布为文章 {article.title}'
        )
        
        # 可选：删除草稿
        # draft.delete()
        
        serializer = ArticleSerializer(article, context={'request': request})
        return Response(serializer.data)
