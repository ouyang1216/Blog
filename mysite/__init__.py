# mysite/__init__.py

# 导入Celery应用
from celery_app import app as celery_app

__all__ = ('celery_app',)
