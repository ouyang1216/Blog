import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../components/Layout';
import { getArticles, getUsers, cachedApi } from '../../utils/api';
import { useUserStore, User } from '../../store/userStore';

interface Article {
  id: number;
  title: string;
  created_at: string;
  view_count: number;
  like_count: number;
  comment_count: number;
}

const Admin: React.FC = () => {
  const router = useRouter();
  const { user } = useUserStore();
  const [articles, setArticles] = useState<Article[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteType, setDeleteType] = useState<'article' | 'user' | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    // 更健壮的权限检查
    if (!user || typeof user.is_staff !== 'boolean' || !user.is_staff) {
      router.push('/login');
      return;
    }

    const fetchData = async () => {
      try {
        const [articlesData, usersData] = await Promise.all([
          getArticles(),
          getUsers()
        ]);
        setArticles(articlesData);
        setUsers(usersData);
      } catch (error) {
        console.error('Failed to fetch data:', error);
        setError('获取数据失败，请刷新页面重试');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, router]);

  // 处理删除确认
  const handleDeleteConfirm = (type: 'article' | 'user', id: number) => {
    setDeleteType(type);
    setDeleteId(id);
    setShowDeleteConfirm(true);
  };

  // 处理删除操作
  const handleDelete = async () => {
    if (!deleteType || !deleteId) return;

    try {
      if (deleteType === 'article') {
        await cachedApi.delete(`/api/article/articles/${deleteId}/`);
        setArticles(articles.filter(article => article.id !== deleteId));
        setSuccess('文章删除成功');
      } else if (deleteType === 'user') {
        await cachedApi.delete(`/api/user/users/${deleteId}/`);
        setUsers(users.filter(user => user.id !== deleteId));
        setSuccess('用户删除成功');
      }
    } catch (error) {
      console.error('Failed to delete:', error);
      setError('删除失败，请重试');
    } finally {
      setShowDeleteConfirm(false);
      setDeleteType(null);
      setDeleteId(null);
      
      // 3秒后清除提示
      setTimeout(() => {
        setError(null);
        setSuccess(null);
      }, 3000);
    }
  };

  // 处理编辑操作
  const handleEdit = (type: 'article' | 'user', id: number) => {
    if (type === 'article') {
      router.push(`/admin/articles/${id}`);
    } else if (type === 'user') {
      router.push(`/admin/users/${id}`);
    }
  };

  // 处理新建操作
  const handleCreate = (type: 'article' | 'user') => {
    if (type === 'article') {
      router.push('/admin/articles/create');
    } else if (type === 'user') {
      router.push('/admin/users/create');
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="loading">
          <div className="loading-spinner"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="admin-container">
        <div className="admin-header">
          <h1>管理面板</h1>
          <p className="text-secondary">欢迎回来，{user?.username}</p>
        </div>
        
        {/* 提示信息 */}
        {error && (
          <div className="error-message">
            <span>{error}</span>
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}
        {success && (
          <div className="success-message">
            <span>{success}</span>
            <button onClick={() => setSuccess(null)}>×</button>
          </div>
        )}
        
        <div className="admin-grid">
          <div className="admin-card card">
            <h3>文章统计</h3>
            <div className="stats">{articles.length}</div>
            <p className="text-secondary">总文章数</p>
            <button 
              className="create-btn" 
              onClick={() => handleCreate('article')}
            >
              新建文章
            </button>
          </div>
          <div className="admin-card card">
            <h3>用户统计</h3>
            <div className="stats">{users.length}</div>
            <p className="text-secondary">总用户数</p>
            <button 
              className="create-btn" 
              onClick={() => handleCreate('user')}
            >
              新建用户
            </button>
          </div>
          <div className="admin-card card">
            <h3>浏览统计</h3>
            <div className="stats">
              {articles.reduce((total, article) => total + article.view_count, 0)}
            </div>
            <p className="text-secondary">总浏览量</p>
          </div>
          <div className="admin-card card">
            <h3>点赞统计</h3>
            <div className="stats">
              {articles.reduce((total, article) => total + article.like_count, 0)}
            </div>
            <p className="text-secondary">总点赞数</p>
          </div>
        </div>

        {/* 快捷导航 */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1rem',
          marginBottom: '2rem'
        }}>
          {[
            { label: '分类管理', path: '/admin/categories', icon: '📁' },
            { label: '标签管理', path: '/admin/tags', icon: '🏷️' },
            { label: '新建文章', path: '/admin/articles/create', icon: '✏️' },
            { label: '新建用户', path: '/admin/users/create', icon: '👤' },
          ].map(item => (
            <button
              key={item.path}
              onClick={() => router.push(item.path)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '1rem 1.25rem',
                background: 'white', borderRadius: 'var(--radius-lg)',
                border: '1px solid #e2e8f0', cursor: 'pointer',
                fontSize: '0.9375rem', fontWeight: '500',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--accent-primary)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)'; }}
            >
              <span style={{ fontSize: '1.5rem' }}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="admin-list-section card">
          <h2>最近文章</h2>
          <div className="admin-list">
            {articles.slice(0, 5).map((article) => (
              <div key={article.id} className="admin-list-item">
                <div className="admin-list-item-content">
                  <h3>{article.title}</h3>
                  <p className="text-secondary">
                    {new Date(article.created_at).toLocaleDateString('zh-CN')}
                  </p>
                </div>
                <div className="admin-list-item-meta">
                  <span className="text-secondary">👁️ {article.view_count}</span>
                  <span className="text-secondary">❤️ {article.like_count}</span>
                  <span className="text-secondary">💬 {article.comment_count}</span>
                </div>
                <div className="admin-list-item-actions">
                  <button 
                    className="edit-btn"
                    onClick={() => handleEdit('article', article.id)}
                  >
                    编辑
                  </button>
                  <button 
                    className="delete-btn"
                    onClick={() => handleDeleteConfirm('article', article.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-list-section card">
          <h2>用户列表</h2>
          <div className="admin-list">
            {users.map((user) => (
              <div key={user.id} className="admin-list-item">
                <div className="admin-list-item-content">
                  <h3>{user.username}</h3>
                  <p className="text-secondary">{user.email}</p>
                </div>
                <div className="admin-list-item-meta">
                  <span className={`${user.is_active ? 'text-primary' : 'text-muted'}`}>
                    {user.is_active ? '活跃' : '禁用'}
                  </span>
                  <span className={`${user.is_staff ? 'text-primary' : 'text-muted'}`}>
                    {user.is_staff ? '管理员' : '普通用户'}
                  </span>
                </div>
                <div className="admin-list-item-actions">
                  <button 
                    className="edit-btn"
                    onClick={() => handleEdit('user', user.id)}
                  >
                    编辑
                  </button>
                  <button 
                    className="delete-btn"
                    onClick={() => handleDeleteConfirm('user', user.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        {/* 删除确认对话框 */}
        {showDeleteConfirm && (
          <div className="delete-confirm-overlay">
            <div className="delete-confirm-dialog">
              <h3>确认删除</h3>
              <p>你确定要删除这个{deleteType === 'article' ? '文章' : '用户'}吗？此操作不可恢复。</p>
              <div className="delete-confirm-actions">
                <button 
                  className="cancel-btn"
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  取消
                </button>
                <button 
                  className="confirm-btn"
                  onClick={handleDelete}
                >
                  确认删除
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Admin;