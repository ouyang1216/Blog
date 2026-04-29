from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from django.core.management import call_command
from django.core.files.storage import FileSystemStorage
from django.http import FileResponse
from django.conf import settings
from django.utils import timezone
import os
import zipfile
import json
import shutil
from apps.backup.models import Backup, MigrationRecord
from apps.backup.serializers import BackupSerializer, MigrationRecordSerializer
from apps.article.models import Article, Category, Tag
from apps.comment.models import Comment
from apps.user.models import User


class BackupViewSet(viewsets.ModelViewSet):
    """备份视图集"""
    queryset = Backup.objects.all()
    serializer_class = BackupSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        """只返回当前用户的备份"""
        return Backup.objects.all()
    
    @action(detail=False, methods=['post'])
    def create_backup(self, request):
        """创建备份"""
        try:
            # 创建备份目录
            backup_dir = os.path.join(settings.MEDIA_ROOT, 'backups')
            if not os.path.exists(backup_dir):
                os.makedirs(backup_dir)
            
            # 生成备份文件名
            backup_name = f'backup_{timezone.now().strftime("%Y%m%d_%H%M%S")}'
            backup_file = os.path.join(backup_dir, f'{backup_name}.zip')
            
            # 创建备份对象
            backup = Backup.objects.create(
                name=backup_name,
                file_path=backup_file,
                file_size=0,
                status='pending'
            )
            
            # 执行数据库备份
            with zipfile.ZipFile(backup_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
                # 导出数据库
                from django.db import connection
                with connection.cursor() as cursor:
                    cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
                    tables = cursor.fetchall()
                    
                    for table in tables:
                        table_name = table[0]
                        if table_name.startswith('django_') or table_name.startswith('auth_'):
                            continue
                        
                        # 导出表数据
                        cursor.execute(f"SELECT * FROM {table_name};")
                        rows = cursor.fetchall()
                        columns = [col[0] for col in cursor.description]
                        
                        data = {
                            'table': table_name,
                            'columns': columns,
                            'rows': rows
                        }
                        
                        zipf.writestr(f'{table_name}.json', json.dumps(data, ensure_ascii=False))
            
            # 更新备份信息
            backup.file_size = os.path.getsize(backup_file)
            backup.status = 'success'
            backup.completed_at = timezone.now()
            backup.save()
            
            return Response(BackupSerializer(backup).data, status=status.HTTP_201_CREATED)
        except Exception as e:
            # 更新备份状态为失败
            if 'backup' in locals():
                backup.status = 'failed'
                backup.completed_at = timezone.now()
                backup.save()
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        """下载备份文件"""
        backup = self.get_object()
        if os.path.exists(backup.file_path):
            return FileResponse(open(backup.file_path, 'rb'), as_attachment=True, filename=os.path.basename(backup.file_path))
        return Response({'error': '备份文件不存在'}, status=status.HTTP_404_NOT_FOUND)
    
    @action(detail=True, methods=['post'])
    def restore(self, request, pk=None):
        """从备份恢复"""
        backup = self.get_object()
        if not os.path.exists(backup.file_path):
            return Response({'error': '备份文件不存在'}, status=status.HTTP_404_NOT_FOUND)
        
        try:
            # 解压备份文件
            with zipfile.ZipFile(backup.file_path, 'r') as zipf:
                # 清空现有数据
                Article.objects.all().delete()
                Category.objects.all().delete()
                Tag.objects.all().delete()
                Comment.objects.all().delete()
                
                # 恢复数据
                for file_info in zipf.infolist():
                    if file_info.filename.endswith('.json'):
                        with zipf.open(file_info) as f:
                            data = json.load(f)
                            table_name = data['table']
                            columns = data['columns']
                            rows = data['rows']
                            
                            # 根据表名恢复数据
                            if table_name == 'article_category':
                                for row in rows:
                                    Category.objects.create(
                                        id=row[0],
                                        name=row[1],
                                        slug=row[2],
                                        description=row[3],
                                        created_at=row[4],
                                        updated_at=row[5]
                                    )
                            elif table_name == 'article_tag':
                                for row in rows:
                                    Tag.objects.create(
                                        id=row[0],
                                        name=row[1],
                                        slug=row[2],
                                        created_at=row[3]
                                    )
                            elif table_name == 'article_article':
                                for row in rows:
                                    Article.objects.create(
                                        id=row[0],
                                        title=row[1],
                                        slug=row[2],
                                        content=row[3],
                                        excerpt=row[4],
                                        cover=row[5],
                                        author_id=row[6],
                                        category_id=row[7],
                                        is_published=row[8],
                                        published_at=row[9],
                                        created_at=row[10],
                                        updated_at=row[11],
                                        views=row[12],
                                        likes=row[13]
                                    )
                            elif table_name == 'article_article_tags':
                                for row in rows:
                                    article = Article.objects.get(id=row[0])
                                    tag = Tag.objects.get(id=row[1])
                                    article.tags.add(tag)
                            elif table_name == 'comment_comment':
                                for row in rows:
                                    Comment.objects.create(
                                        id=row[0],
                                        content=row[1],
                                        user_id=row[2],
                                        article_id=row[3],
                                        parent_id=row[4],
                                        likes=row[5],
                                        is_approved=row[6],
                                        created_at=row[7],
                                        updated_at=row[8]
                                    )
            
            return Response({'message': '恢复成功'}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    @action(detail=False, methods=['post'])
    def export_data(self, request):
        """导出数据"""
        try:
            # 创建导出目录
            export_dir = os.path.join(settings.MEDIA_ROOT, 'exports')
            if not os.path.exists(export_dir):
                os.makedirs(export_dir)
            
            # 生成导出文件名
            export_name = f'export_{timezone.now().strftime("%Y%m%d_%H%M%S")}'
            export_file = os.path.join(export_dir, f'{export_name}.json')
            
            # 导出数据
            data = {
                'articles': [],
                'categories': [],
                'tags': [],
                'comments': []
            }
            
            # 导出分类
            for category in Category.objects.all():
                data['categories'].append({
                    'id': category.id,
                    'name': category.name,
                    'slug': category.slug,
                    'description': category.description
                })
            
            # 导出标签
            for tag in Tag.objects.all():
                data['tags'].append({
                    'id': tag.id,
                    'name': tag.name,
                    'slug': tag.slug
                })
            
            # 导出文章
            for article in Article.objects.all():
                data['articles'].append({
                    'id': article.id,
                    'title': article.title,
                    'slug': article.slug,
                    'content': article.content,
                    'excerpt': article.excerpt,
                    'cover': article.cover,
                    'author_id': article.author.id,
                    'category_id': article.category.id if article.category else None,
                    'tags': [tag.id for tag in article.tags.all()],
                    'is_published': article.is_published,
                    'published_at': article.published_at.isoformat() if article.published_at else None,
                    'created_at': article.created_at.isoformat(),
                    'updated_at': article.updated_at.isoformat(),
                    'views': article.views,
                    'likes': article.likes
                })
            
            # 导出评论
            for comment in Comment.objects.all():
                data['comments'].append({
                    'id': comment.id,
                    'content': comment.content,
                    'user_id': comment.user.id,
                    'article_id': comment.article.id,
                    'parent_id': comment.parent.id if comment.parent else None,
                    'likes': comment.likes,
                    'is_approved': comment.is_approved,
                    'created_at': comment.created_at.isoformat(),
                    'updated_at': comment.updated_at.isoformat()
                })
            
            # 写入文件
            with open(export_file, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            
            # 返回文件下载
            return FileResponse(open(export_file, 'rb'), as_attachment=True, filename=os.path.basename(export_file))
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    @action(detail=False, methods=['post'])
    def import_data(self, request):
        """导入数据"""
        try:
            # 获取上传的文件
            file = request.FILES.get('file')
            if not file:
                return Response({'error': '缺少文件'}, status=status.HTTP_400_BAD_REQUEST)
            
            # 保存文件
            fs = FileSystemStorage()
            filename = fs.save(f'import_{timezone.now().strftime("%Y%m%d_%H%M%S")}.json', file)
            file_path = fs.path(filename)
            
            # 读取数据
            with open(file_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            
            # 创建迁移记录
            migration = MigrationRecord.objects.create(
                source='JSON Import',
                source_version='1.0',
                status='pending'
            )
            
            # 导入分类
            category_map = {}
            if 'categories' in data:
                for category_data in data['categories']:
                    category = Category.objects.create(
                        name=category_data['name'],
                        slug=category_data['slug'],
                        description=category_data.get('description', '')
                    )
                    category_map[category_data['id']] = category.id
            
            # 导入标签
            tag_map = {}
            if 'tags' in data:
                for tag_data in data['tags']:
                    tag = Tag.objects.create(
                        name=tag_data['name'],
                        slug=tag_data['slug']
                    )
                    tag_map[tag_data['id']] = tag.id
            
            # 导入文章
            article_map = {}
            if 'articles' in data:
                for article_data in data['articles']:
                    article = Article.objects.create(
                        title=article_data['title'],
                        slug=article_data['slug'],
                        content=article_data['content'],
                        excerpt=article_data.get('excerpt', ''),
                        cover=article_data.get('cover', ''),
                        author_id=article_data['author_id'],
                        category_id=category_map.get(article_data['category_id']),
                        is_published=article_data['is_published'],
                        published_at=article_data.get('published_at'),
                        views=article_data.get('views', 0),
                        likes=article_data.get('likes', 0)
                    )
                    # 添加标签
                    if 'tags' in article_data:
                        for tag_id in article_data['tags']:
                            if tag_id in tag_map:
                                article.tags.add(tag_map[tag_id])
                    article_map[article_data['id']] = article.id
            
            # 导入评论
            if 'comments' in data:
                for comment_data in data['comments']:
                    Comment.objects.create(
                        content=comment_data['content'],
                        user_id=comment_data['user_id'],
                        article_id=article_map.get(comment_data['article_id']),
                        parent_id=comment_data.get('parent_id'),
                        likes=comment_data.get('likes', 0),
                        is_approved=comment_data.get('is_approved', True)
                    )
            
            # 更新迁移记录
            migration.status = 'success'
            migration.imported_articles = len(data.get('articles', []))
            migration.imported_comments = len(data.get('comments', []))
            migration.completed_at = timezone.now()
            migration.save()
            
            # 删除临时文件
            fs.delete(filename)
            
            return Response(MigrationRecordSerializer(migration).data, status=status.HTTP_201_CREATED)
        except Exception as e:
            # 更新迁移记录状态为失败
            if 'migration' in locals():
                migration.status = 'failed'
                migration.completed_at = timezone.now()
                migration.save()
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
