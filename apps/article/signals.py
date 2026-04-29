# apps/article/signals.py
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from apps.article.models import Article
from apps.article.documents import ArticleDocument


@receiver(post_save, sender=Article)
def update_article_elasticsearch(sender, instance, created, **kwargs):
    """文章保存后同步到Elasticsearch"""
    # 只同步已发布的文章
    if instance.is_published:
        article_doc = ArticleDocument()
        article_doc.update(instance)


@receiver(post_delete, sender=Article)
def delete_article_elasticsearch(sender, instance, **kwargs):
    """文章删除后从Elasticsearch删除"""
    article_doc = ArticleDocument()
    article_doc.delete(instance)
