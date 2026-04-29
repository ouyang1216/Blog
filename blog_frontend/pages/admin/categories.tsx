import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../components/Layout';
import { cachedApi } from '../../utils/api';
import { useUserStore } from '../../store/userStore';

interface Category {
  id: number;
  name: string;
  slug: string;
  article_count: number;
}

const Categories: React.FC = () => {
  const router = useRouter();
  const { user } = useUserStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCategory, setNewCategory] = useState({ name: '', slug: '' });

  useEffect(() => {
    // 权限检查
    if (!user || typeof user.is_staff !== 'boolean' || !user.is_staff) {
      router.push('/login');
      return;
    }

    const fetchCategories = async () => {
      try {
        const response = await cachedApi.get('/api/article/categories/');
        setCategories(response.data.results || []);
      } catch (error) {
        console.error('Failed to fetch categories:', error);
        setError('获取分类数据失败，请刷新页面重试');
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, [user, router]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await cachedApi.post('/api/article/categories/', newCategory);
      setCategories([...categories, response.data]);
      setNewCategory({ name: '', slug: '' });
      setShowCreateForm(false);
      setSuccess('分类创建成功');
      
      // 3秒后清除提示
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to create category:', error);
      setError('创建分类失败，请重试');
    }
  };

  const handleDeleteCategory = async (id: number) => {
    if (window.confirm('确定要删除这个分类吗？')) {
      try {
        await cachedApi.delete(`/api/article/categories/${id}/`);
        setCategories(categories.filter(category => category.id !== id));
        setSuccess('分类删除成功');
        
        // 3秒后清除提示
        setTimeout(() => setSuccess(null), 3000);
      } catch (error) {
        console.error('Failed to delete category:', error);
        setError('删除分类失败，请重试');
      }
    }
  };

  const handleEditCategory = (id: number) => {
    router.push(`/admin/categories/${id}`);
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
        <button
          onClick={() => router.push('/admin')}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.5rem 1rem', marginBottom: '1.5rem',
            backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)',
            border: 'none', borderRadius: 'var(--radius-md)',
            fontSize: '0.875rem', cursor: 'pointer', transition: 'all 0.3s ease'
          }}
        >
          ← 返回管理面板
        </button>
        <div className="admin-header card">
          <h1>分类管理</h1>
          <p className="text-secondary">管理文章分类</p>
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
        
        <div className="card">
          <div className="card-header">
            <h2>分类列表</h2>
            <button 
              className="create-btn"
              onClick={() => setShowCreateForm(!showCreateForm)}
            >
              {showCreateForm ? '取消' : '创建分类'}
            </button>
          </div>
          
          {showCreateForm && (
            <div className="create-form">
              <form onSubmit={handleCreateCategory}>
                <div className="form-group">
                  <label htmlFor="name">分类名称</label>
                  <input
                    type="text"
                    id="name"
                    value={newCategory.name}
                    onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="slug">分类别名 (slug)</label>
                  <input
                    type="text"
                    id="slug"
                    value={newCategory.slug}
                    onChange={(e) => setNewCategory({ ...newCategory, slug: e.target.value })}
                    required
                  />
                </div>
                <div className="form-actions">
                  <button type="submit" className="submit-btn">
                    创建
                  </button>
                </div>
              </form>
            </div>
          )}
          
          <div className="admin-list">
            {categories.map((category) => (
              <div key={category.id} className="admin-list-item">
                <div className="admin-list-item-content">
                  <h3>{category.name}</h3>
                  <p className="text-secondary">{category.slug}</p>
                </div>
                <div className="admin-list-item-meta">
                  <span className="text-secondary">{category.article_count} 篇文章</span>
                </div>
                <div className="admin-list-item-actions">
                  <button 
                    className="edit-btn"
                    onClick={() => handleEditCategory(category.id)}
                  >
                    编辑
                  </button>
                  <button 
                    className="delete-btn"
                    onClick={() => handleDeleteCategory(category.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Categories;