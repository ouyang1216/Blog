import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../../components/Layout';
import { cachedApi } from '../../../utils/api';
import { useUserStore } from '../../../store/userStore';

const TagEdit: React.FC = () => {
  const router = useRouter();
  const { id } = router.query;
  const { user } = useUserStore();
  const [tag, setTag] = useState({ name: '', slug: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!router.isReady) return;

    // 权限检查
    if (!user || typeof user.is_staff !== 'boolean' || !user.is_staff) {
      router.push('/login');
      return;
    }

    if (!id) return;

    const fetchTag = async () => {
      try {
        const response = await cachedApi.get(`/api/article/tags/${id}/`);
        setTag(response.data);
      } catch (error) {
        console.error('Failed to fetch tag:', error);
        setError('获取标签数据失败，请重试');
      } finally {
        setLoading(false);
      }
    };

    fetchTag();
  }, [user, router, id]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setTag(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await cachedApi.put(`/api/article/tags/${id}/`, tag);
      setSuccess('标签更新成功');
      
      // 2秒后跳转到标签列表
      setTimeout(() => {
        router.push('/admin/tags');
      }, 2000);
    } catch (error) {
      console.error('Failed to update tag:', error);
      setError('更新标签失败，请重试');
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
          onClick={() => router.push('/admin/tags')}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.5rem 1rem', marginBottom: '1.5rem',
            backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)',
            border: 'none', borderRadius: 'var(--radius-md)',
            fontSize: '0.875rem', cursor: 'pointer', transition: 'all 0.3s ease'
          }}
        >
          ← 返回标签管理
        </button>
        <div className="admin-header card">
          <h1>编辑标签</h1>
          <p className="text-secondary">修改标签信息</p>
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
              <label htmlFor="name">标签名称</label>
              <input
                type="text"
                id="name"
                name="name"
                value={tag.name}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="slug">标签别名 (slug)</label>
              <input
                type="text"
                id="slug"
                name="slug"
                value={tag.slug}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-actions">
              <button type="button" className="cancel-btn" onClick={() => router.push('/admin/tags')}>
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

export default TagEdit;