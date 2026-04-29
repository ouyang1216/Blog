import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../../components/Layout';
import { cachedApi } from '../../../utils/api';
import { useUserStore } from '../../../store/userStore';

interface UserFormData {
  username: string;
  email: string;
  password: string;
  is_staff: boolean;
  is_active: boolean;
}

const UserCreate: React.FC = () => {
  const router = useRouter();
  const { user } = useUserStore();
  const [formData, setFormData] = useState<UserFormData>({
    username: '',
    email: '',
    password: '',
    is_staff: false,
    is_active: true
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    // 权限检查
    if (!user || typeof user.is_staff !== 'boolean' || !user.is_staff) {
      router.push('/login');
      return;
    }
    setLoading(false);
  }, [user, router]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev, 
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await cachedApi.post('/api/user/users/', formData);
      setSuccess('用户创建成功');
      
      // 2秒后跳转到管理面板
      setTimeout(() => {
        router.push('/admin');
      }, 2000);
    } catch (error) {
      console.error('Failed to create user:', error);
      setError('创建用户失败，请重试');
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
          <h1>创建用户</h1>
          <p className="text-secondary">添加新用户</p>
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
              <label htmlFor="username">用户名</label>
              <input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="email">邮箱</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">密码</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group checkbox-group">
              <label htmlFor="is_staff">
                <input
                  type="checkbox"
                  id="is_staff"
                  name="is_staff"
                  checked={formData.is_staff}
                  onChange={handleInputChange}
                />
                管理员权限
              </label>
            </div>

            <div className="form-group checkbox-group">
              <label htmlFor="is_active">
                <input
                  type="checkbox"
                  id="is_active"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={handleInputChange}
                />
                账户激活
              </label>
            </div>

            <div className="form-actions">
              <button type="button" className="cancel-btn" onClick={() => router.push('/admin')}>
                取消
              </button>
              <button type="submit" className="submit-btn" disabled={saving}>
                {saving ? '创建中...' : '创建'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
};

export default UserCreate;