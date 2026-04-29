# apps/article/tests.py
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from apps.user.models import User
from apps.article.models import Article, Category, Tag


class CategoryModelTest(TestCase):
    """测试分类模型"""
    
    def setUp(self):
        """设置测试数据"""
        self.category = Category.objects.create(
            name='Technology',
            slug='technology',
            description='Technology articles'
        )
    
    def test_category_creation(self):
        """测试分类创建"""
        self.assertEqual(self.category.name, 'Technology')
        self.assertEqual(self.category.slug, 'technology')
        self.assertEqual(self.category.description, 'Technology articles')
    
    def test_category_str(self):
        """测试分类字符串表示"""
        self.assertEqual(str(self.category), 'Technology')


class TagModelTest(TestCase):
    """测试标签模型"""
    
    def setUp(self):
        """设置测试数据"""
        self.tag = Tag.objects.create(
            name='Django',
            slug='django'
        )
    
    def test_tag_creation(self):
        """测试标签创建"""
        self.assertEqual(self.tag.name, 'Django')
        self.assertEqual(self.tag.slug, 'django')
    
    def test_tag_str(self):
        """测试标签字符串表示"""
        self.assertEqual(str(self.tag), 'Django')


class ArticleModelTest(TestCase):
    """测试文章模型"""
    
    def setUp(self):
        """设置测试数据"""
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpassword123'
        )
        self.category = Category.objects.create(
            name='Technology',
            slug='technology'
        )
        self.tag = Tag.objects.create(
            name='Django',
            slug='django'
        )
        self.article = Article.objects.create(
            title='Test Article',
            slug='test-article',
            content='Test content',
            excerpt='Test excerpt',
            author=self.user,
            category=self.category,
            is_published=True
        )
        self.article.tags.add(self.tag)
    
    def test_article_creation(self):
        """测试文章创建"""
        self.assertEqual(self.article.title, 'Test Article')
        self.assertEqual(self.article.slug, 'test-article')
        self.assertEqual(self.article.author, self.user)
        self.assertEqual(self.article.category, self.category)
        self.assertTrue(self.article.tags.filter(id=self.tag.id).exists())
    
    def test_article_str(self):
        """测试文章字符串表示"""
        self.assertEqual(str(self.article), 'Test Article')


class ArticleAPITest(TestCase):
    """测试文章API"""
    
    def setUp(self):
        """设置测试数据"""
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpassword123'
        )
        self.admin = User.objects.create_superuser(
            username='admin',
            email='admin@example.com',
            password='adminpassword123'
        )
        self.category = Category.objects.create(
            name='Technology',
            slug='technology'
        )
        self.tag = Tag.objects.create(
            name='Django',
            slug='django'
        )
        self.article = Article.objects.create(
            title='Test Article',
            slug='test-article',
            content='Test content',
            excerpt='Test excerpt',
            author=self.user,
            category=self.category,
            is_published=True
        )
        self.article.tags.add(self.tag)
    
    def test_get_article_list(self):
        """测试获取文章列表"""
        # 先登录获取token
        login_url = reverse('user:user-login')
        login_data = {
            'username': 'testuser',
            'password': 'testpassword123'
        }
        login_response = self.client.post(login_url, login_data, format='json')
        token = login_response.data['access']
        
        # 使用token获取文章列表
        url = reverse('article:article-list')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['results']), 1)
    
    def test_create_article(self):
        """测试创建文章"""
        # 先登录获取token
        login_url = reverse('user:user-login')
        login_data = {
            'username': 'testuser',
            'password': 'testpassword123'
        }
        login_response = self.client.post(login_url, login_data, format='json')
        token = login_response.data['access']
        
        # 使用token创建文章
        url = reverse('article:article-list')
        data = {
            'title': 'New Article',
            'slug': 'new-article',
            'content': 'New content',
            'excerpt': 'New excerpt',
            'category': self.category.id,
            'tags': [self.tag.id],
            'is_published': True
        }
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Article.objects.count(), 2)
    
    def test_get_article_detail(self):
        """测试获取文章详情"""
        # 先登录获取token
        login_url = reverse('user:user-login')
        login_data = {
            'username': 'testuser',
            'password': 'testpassword123'
        }
        login_response = self.client.post(login_url, login_data, format='json')
        token = login_response.data['access']
        
        # 使用token获取文章详情
        url = reverse('article:article-detail', args=[self.article.id])
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['title'], 'Test Article')
