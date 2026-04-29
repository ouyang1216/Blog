# apps/article/documents.py
# 尝试导入Elasticsearch相关模块，失败时不影响系统运行
try:
    from django_elasticsearch_dsl import Document, fields
    from django_elasticsearch_dsl.registries import registry
    from apps.article.models import Article, Category, Tag
    
    @registry.register_document
    class ArticleDocument(Document):
        """文章Elasticsearch文档"""
        id = fields.IntegerField()
        title = fields.TextField(analyzer='ik_max_word', search_analyzer='ik_smart')
        content = fields.TextField(analyzer='ik_max_word', search_analyzer='ik_smart')
        excerpt = fields.TextField(analyzer='ik_max_word', search_analyzer='ik_smart')
        slug = fields.KeywordField()
        author = fields.ObjectField(properties={
            'id': fields.IntegerField(),
            'username': fields.KeywordField(),
        })
        category = fields.ObjectField(properties={
            'id': fields.IntegerField(),
            'name': fields.KeywordField(),
            'slug': fields.KeywordField(),
        })
        tags = fields.NestedField(properties={
            'id': fields.IntegerField(),
            'name': fields.KeywordField(),
            'slug': fields.KeywordField(),
        })
        views = fields.IntegerField()
        likes = fields.IntegerField()
        is_published = fields.BooleanField()
        published_at = fields.DateField()
        created_at = fields.DateField()
        updated_at = fields.DateField()
        
        class Index:
            name = 'articles'
            settings = {
                'number_of_shards': 1,
                'number_of_replicas': 0,
            }
        
        class Django:
            model = Article
            fields = []
            related_models = [Category, Tag]
        
        def get_queryset(self):
            """获取查询集"""
            return super().get_queryset().select_related('author', 'category').prefetch_related('tags')
        
        def get_instances_from_related(self, related_instance):
            """从关联模型获取实例"""
            if isinstance(related_instance, Category):
                return related_instance.article_set.all()
            elif isinstance(related_instance, Tag):
                return related_instance.article_set.all()
            return []
except Exception as e:
    # 打印错误信息到控制台，便于调试
    import sys
    print(f"Error loading Elasticsearch documents: {str(e)}", file=sys.stderr)
    # 定义一个空的ArticleDocument类，避免导入错误
    class ArticleDocument:
        pass
