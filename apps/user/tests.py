# apps/user/tests.py
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from apps.user.models import User


class UserModelTest(TestCase):
    """测试用户模型"""
    
    def setUp(self):
        """设置测试数据"""
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpassword123'
        )
    
    def test_user_creation(self):
        """测试用户创建"""
        self.assertEqual(self.user.username, 'testuser')
        self.assertEqual(self.user.email, 'test@example.com')
        self.assertTrue(self.user.check_password('testpassword123'))
    
    def test_user_str(self):
        """测试用户字符串表示"""
        self.assertEqual(str(self.user), 'testuser')


class UserAPITest(TestCase):
    """测试用户API"""
    
    def setUp(self):
        """设置测试数据"""
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpassword123'
        )
        # 创建管理员用户
        self.admin = User.objects.create_superuser(
            username='admin',
            email='admin@example.com',
            password='adminpassword123'
        )
    
    def test_register(self):
        """测试用户注册"""
        url = reverse('user:user-register')
        data = {
            'username': 'newuser',
            'email': 'new@example.com',
            'password': 'newpassword123',
            'password2': 'newpassword123'
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(User.objects.count(), 3)  # 原有的testuser和admin，加上新注册的newuser
    
    def test_login(self):
        """测试用户登录"""
        url = reverse('user:user-login')
        data = {
            'username': 'testuser',
            'password': 'testpassword123'
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
    
    def test_get_current_user(self):
        """测试获取当前用户信息"""
        # 先登录获取token
        login_url = reverse('user:user-login')
        login_data = {
            'username': 'testuser',
            'password': 'testpassword123'
        }
        login_response = self.client.post(login_url, login_data, format='json')
        token = login_response.data['access']
        
        # 使用token获取当前用户信息
        me_url = reverse('user:user-me')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get(me_url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['username'], 'testuser')
