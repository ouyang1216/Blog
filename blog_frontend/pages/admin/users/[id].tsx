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

const UserEdit: React.FC = () => {
  const router = useRouter();
  const id = router.query.id as string | undefined;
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
    if (!user || typeof user.is_staff !== 'boolean' || !user.is_staff) {
      router.push('/login');
      return;
    }

    if (!id) return;

    const fetchUser = async () => {
      try {
        const userResponse = await cachedApi.get(`/api/user/users/${id}/`);
        const userData = userResponse.data;
        
        // 设置表单数据
        setFormData({
          username: userData.username || '',
          email: userData.email || '',
          password: '', // 密码不显示
          is_staff: userData.is_staff || false,
          is_active: userData.is_active || true
        });
      } catch (error) {
        console.error('Failed to fetch user:', error);
        setError('获取用户数据失败，请重试');
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [user, router, id]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const target = e.target as HTMLInputElement;
    setFormData(prev => ({
      ...prev, 
      [name]: type === 'checkbox' ? target.checked : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    // 准备提交数据，只包含需要更新的字段
    const submitData = { ...formData };
    if (!submitData.password) {
      delete submitData.password; // 如果密码为空，不更新密码
    }

    try {
      await cachedApi.put(`/api/user/users/${id}/`, submitData);
      setSuccess('用户更新成功');
      
      // 2秒后跳转到管理面板
      setTimeout(() => {
        router.push('/admin');
      }, 2000);
    } catch (error) {
      console.error('Failed to update user:', error);
      setError('更新用户失败，请重试');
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
          <h1>编辑用户</h1>
          <p className="text-secondary">修改用户信息</p>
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
              <label htmlFor="password">密码 (留空表示不修改)</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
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
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
};

export default UserEdit;