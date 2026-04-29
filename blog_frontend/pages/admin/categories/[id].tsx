import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../../components/Layout';
import { cachedApi } from '../../../utils/api';
import { useUserStore } from '../../../store/userStore';

const CategoryEdit: React.FC = () => {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const { user } = useUserStore();
  const [category, setCategory] = useState({ name: '', slug: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user || typeof user.is_staff !== 'boolean' || !user.is_staff) {
      router.push('/login');
      return;
    }

    if (!id) return;

    const fetchCategory = async () => {
      try {
        const response = await cachedApi.get(`/api/article/categories/${id}/`);
        setCategory(response.data);
      } catch (error) {
        console.error('Failed to fetch category:', error);
        setError('获取分类数据失败，请重试');
      } finally {
        setLoading(false);
      }
    };

    fetchCategory();
  }, [user, router, id]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setCategory(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await cachedApi.put(`/api/article/categories/${id}/`, category);
      setSuccess('分类更新成功');
      
      // 2秒后跳转到分类列表
      setTimeout(() => {
        router.push('/admin/categories');
      }, 2000);
    } catch (error) {
      console.error('Failed to update category:', error);
      setError('更新分类失败，请重试');
    } finally {
      setSaving(false);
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
        <button
          onClick={() => router.push('/admin/categories')}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.5rem 1rem', marginBottom: '1.5rem',
            backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)',
            border: 'none', borderRadius: 'var(--radius-md)',
            fontSize: '0.875rem', cursor: 'pointer', transition: 'all 0.3s ease'
          }}
        >
          ← 返回分类管理
        </button>
        <div className="admin-header card">
          <h1>编辑分类</h1>
          <p className="text-secondary">修改分类信息</p>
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

        <div className="card admin-form-section">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="name">分类名称</label>
              <input
                type="text"
                id="name"
                name="name"
                value={category.name}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="slug">分类别名 (slug)</label>
              <input
                type="text"
                id="slug"
                name="slug"
                value={category.slug}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-actions">
              <button type="button" className="cancel-btn" onClick={() => router.push('/admin/categories')}>
                取消
              </button>
              <button type="submit" className="submit-btn" disabled={saving}>
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
};

export default CategoryEdit;