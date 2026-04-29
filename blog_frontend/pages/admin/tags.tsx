import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../components/Layout';
import { cachedApi } from '../../utils/api';
import { useUserStore } from '../../store/userStore';

interface Tag {
  id: number;
  name: string;
  slug: string;
  article_count: number;
}

const Tags: React.FC = () => {
  const router = useRouter();
  const { user } = useUserStore();
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTag, setNewTag] = useState({ name: '', slug: '' });

  useEffect(() => {
    // 权限检查
    if (!user || typeof user.is_staff !== 'boolean' || !user.is_staff) {
      router.push('/login');
      return;
    }

    const fetchTags = async () => {
      try {
        const response = await cachedApi.get('/api/article/tags/');
        setTags(response.data.results || []);
      } catch (error) {
        console.error('Failed to fetch tags:', error);
        setError('获取标签数据失败，请刷新页面重试');
      } finally {
        setLoading(false);
      }
    };

    fetchTags();
  }, [user, router]);

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await cachedApi.post('/api/article/tags/', newTag);
      setTags([...tags, response.data]);
      setNewTag({ name: '', slug: '' });
      setShowCreateForm(false);
      setSuccess('标签创建成功');
      
      // 3秒后清除提示
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to create tag:', error);
      setError('创建标签失败，请重试');
    }
  };

  const handleDeleteTag = async (id: number) => {
    if (window.confirm('确定要删除这个标签吗？')) {
      try {
        await cachedApi.delete(`/api/article/tags/${id}/`);
        setTags(tags.filter(tag => tag.id !== id));
        setSuccess('标签删除成功');
        
        // 3秒后清除提示
        setTimeout(() => setSuccess(null), 3000);
      } catch (error) {
        console.error('Failed to delete tag:', error);
        setError('删除标签失败，请重试');
      }
    }
  };

  const handleEditTag = (id: number) => {
    router.push(`/admin/tags/${id}`);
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
          <h1>标签管理</h1>
          <p className="text-secondary">管理文章标签</p>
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
            <h2>标签列表</h2>
            <button 
              className="create-btn"
              onClick={() => setShowCreateForm(!showCreateForm)}
            >
              {showCreateForm ? '取消' : '创建标签'}
            </button>
          </div>
          
          {showCreateForm && (
            <div className="create-form">
              <form onSubmit={handleCreateTag}>
                <div className="form-group">
                  <label htmlFor="name">标签名称</label>
                  <input
                    type="text"
                    id="name"
                    value={newTag.name}
                    onChange={(e) => setNewTag({ ...newTag, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="slug">标签别名 (slug)</label>
                  <input
                    type="text"
                    id="slug"
                    value={newTag.slug}
                    onChange={(e) => setNewTag({ ...newTag, slug: e.target.value })}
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
            {tags.map((tag) => (
              <div key={tag.id} className="admin-list-item">
                <div className="admin-list-item-content">
                  <h3>{tag.name}</h3>
                  <p className="text-secondary">{tag.slug}</p>
                </div>
                <div className="admin-list-item-meta">
                  <span className="text-secondary">{tag.article_count} 篇文章</span>
                </div>
                <div className="admin-list-item-actions">
                  <button 
                    className="edit-btn"
                    onClick={() => handleEditTag(tag.id)}
                  >
                    编辑
                  </button>
                  <button 
                    className="delete-btn"
                    onClick={() => handleDeleteTag(tag.id)}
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

export default Tags;