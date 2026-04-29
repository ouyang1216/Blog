import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '../components/Layout';
import { useUserStore } from '../store/userStore';
import { cachedApi, deleteArticle, deleteComment } from '../utils/api';

interface Article {
  id: number;
  title: string;
  created_at: string;
  views: number;
  likes: number;
}

interface Comment {
  id: number;
  content: string;
  created_at: string;
  article: {
    id: number;
    title: string;
  };
}

const MyPage: React.FC = () => {
  const router = useRouter();
  const { user, logout, updateUser } = useUserStore();
  const [userDetails, setUserDetails] = useState<any>(null);
  const [userArticles, setUserArticles] = useState<Article[]>([]);
  const [userComments, setUserComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [editFormData, setEditFormData] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('articles'); // articles, comments, likes
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteArticleId, setDeleteArticleId] = useState<number | null>(null);
  const [showDeleteCommentConfirm, setShowDeleteCommentConfirm] = useState(false);
  const [deleteCommentId, setDeleteCommentId] = useState<number | null>(null);

  useEffect(() => {
    // 检查用户是否登录
    if (!user) {
      router.push('/login');
      return;
    }

    const fetchData = async () => {
      setLoading(true);
      try {
        const [detailsRes, articlesRes, commentsRes] = await Promise.all([
          cachedApi.get(`/api/user/users/${user.id}/`),
          cachedApi.get(`/api/article/articles/?author=${user.id}`),
          cachedApi.get(`/api/comment/comments/?user=${user.id}`),
        ]);

        setUserDetails(detailsRes.data);
        setEditFormData({
          username: detailsRes.data.username,
          email: detailsRes.data.email,
          password: ''
        });
        setUserArticles(articlesRes.data.results || []);
        setUserComments(commentsRes.data.results || []);
      } catch (error) {
        console.error('Failed to fetch data:', error);
        setError('获取用户信息失败');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, router]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      // 准备提交数据，只包含需要更新的字段
      const submitData = { ...editFormData };
      if (!submitData.password) {
        delete submitData.password;
      }

      const response = await cachedApi.put(`/api/user/users/${user.id}/`, submitData);
      setUserDetails(response.data);
      updateUser(response.data);
      setShowEditForm(false);
      setSuccess('用户信息更新成功');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to update user:', error);
      setError('更新用户信息失败，请重试');
      setTimeout(() => setError(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteArticle = async () => {
    if (!deleteArticleId) return;

    try {
      await deleteArticle(deleteArticleId);
      setUserArticles(prev => prev.filter(a => a.id !== deleteArticleId));
      setSuccess('文章删除成功');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to delete article:', error);
      setError('删除文章失败，请重试');
      setTimeout(() => setError(null), 3000);
    } finally {
      setShowDeleteConfirm(false);
      setDeleteArticleId(null);
    }
  };

  const handleDeleteComment = async () => {
    if (!deleteCommentId) return;

    try {
      await deleteComment(deleteCommentId);
      setUserComments(prev => prev.filter(c => c.id !== deleteCommentId));
      setSuccess('评论删除成功');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to delete comment:', error);
      setError('删除评论失败，请重试');
      setTimeout(() => setError(null), 3000);
    } finally {
      setShowDeleteCommentConfirm(false);
      setDeleteCommentId(null);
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

  if (!userDetails) {
    return (
      <Layout>
        <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
          <h2>用户信息不存在</h2>
          <p className="text-secondary">抱歉，无法获取用户信息。</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="profile-container card">
        {/* 返回按钮 */}
        <button
          onClick={() => router.back()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 1rem',
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: 'none',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.875rem',
            cursor: 'pointer',
            marginBottom: '1.5rem',
            transition: 'all 0.3s ease'
          }}
        >
          ← 返回
        </button>

        <h1>我的</h1>
        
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
        
        <div className="profile-section">
          <div className="section-header">
            <h2>基本信息</h2>
            <button 
              className="edit-btn"
              onClick={() => setShowEditForm(!showEditForm)}
            >
              {showEditForm ? '取消' : '编辑信息'}
            </button>
          </div>
          
          {showEditForm ? (
            <form onSubmit={handleUpdateUser} className="edit-form">
              <div className="form-group">
                <label htmlFor="username">用户名</label>
                <input
                  type="text"
                  id="username"
                  name="username"
                  value={editFormData.username}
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
                  value={editFormData.email}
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
                  value={editFormData.password}
                  onChange={handleInputChange}
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="submit-btn" disabled={saving}>
                  {saving ? '保存中...' : '保存'}
                </button>
              </div>
            </form>
          ) : (
            <div className="profile-info">
              <div className="profile-info-item">
                <label>用户名：</label>
                <span>{userDetails.username}</span>
              </div>
              <div className="profile-info-item">
                <label>邮箱：</label>
                <span>{userDetails.email}</span>
              </div>
              <div className="profile-info-item">
                <label>注册时间：</label>
                <span>{new Date(userDetails.date_joined).toLocaleString('zh-CN')}</span>
              </div>
              <div className="profile-info-item">
                <label>最后登录：</label>
                <span>{userDetails.last_login ? new Date(userDetails.last_login).toLocaleString('zh-CN') : '从未登录'}</span>
              </div>
              <div className="profile-info-item">
                <label>用户角色：</label>
                <span>{userDetails.is_staff ? '管理员' : '普通用户'}</span>
              </div>
              <div className="profile-info-item">
                <label>账户状态：</label>
                <span>{userDetails.is_active ? '活跃' : '禁用'}</span>
              </div>
            </div>
          )}
        </div>
        
        <div className="profile-section" style={{ marginTop: '2rem' }}>
          <div className="section-header" style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <h2>我的内容</h2>
              <button
                onClick={() => router.push('/article/create')}
                style={{
                  padding: '0.375rem 0.875rem',
                  backgroundColor: 'var(--accent-primary)',
                  color: 'white',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.8125rem',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease'
                }}
              >
                + 发布文章
              </button>
            </div>
            <div className="tab-navigation">
              <button 
                className={`tab-btn ${activeTab === 'articles' ? 'active' : ''}`}
                onClick={() => setActiveTab('articles')}
              >
                文章
              </button>
              <button
                className={`tab-btn ${activeTab === 'comments' ? 'active' : ''}`}
                onClick={() => setActiveTab('comments')}
              >
                评论
              </button>
            </div>
          </div>
          
          {activeTab === 'articles' && (
            <div className="tab-content">
              {userArticles.length === 0 ? (
                <p className="text-secondary">您还没有发布过文章</p>
              ) : (
                <div className="articles-list">
                  {userArticles.map((article) => (
                    <div key={article.id} className="article-item">
                      <h3>
                        <a href={`/article/${article.id}`}>{article.title}</a>
                      </h3>
                      <div className="article-meta">
                        <span>{new Date(article.created_at).toLocaleDateString('zh-CN')}</span>
                        <span>•</span>
                        <span>{article.views} 阅读</span>
                        <span>•</span>
                        <span>{article.likes} 点赞</span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                        <a
                          href={`/article/edit/${article.id}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.375rem',
                            padding: '0.375rem 0.875rem',
                            backgroundColor: 'var(--accent-primary)',
                            color: 'white',
                            borderRadius: 'var(--radius-md)',
                            fontSize: '0.8125rem',
                            fontWeight: '500',
                            textDecoration: 'none',
                            transition: 'all 0.3s ease'
                          }}
                        >
                          <span>✏️</span>
                          <span>编辑</span>
                        </a>
                        <button
                          onClick={() => { setDeleteArticleId(article.id); setShowDeleteConfirm(true); }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.375rem',
                            padding: '0.375rem 0.875rem',
                            backgroundColor: 'transparent',
                            color: '#e53935',
                            border: '1px solid #e53935',
                            borderRadius: 'var(--radius-md)',
                            fontSize: '0.8125rem',
                            fontWeight: '500',
                            cursor: 'pointer',
                            transition: 'all 0.3s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#e53935';
                            e.currentTarget.style.color = 'white';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.color = '#e53935';
                          }}
                        >
                          <span>🗑️</span>
                          <span>删除</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          
          {activeTab === 'comments' && (
            <div className="tab-content">
              {userComments.length === 0 ? (
                <p className="text-secondary">您还没有发表过评论</p>
              ) : (
                <div className="comments-list">
                  {userComments.map((comment) => (
                    <div key={comment.id} className="comment-item" style={{ position: 'relative' }}>
                      <div className="comment-content">
                        <p>{comment.content}</p>
                      </div>
                      <div className="comment-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <span>{new Date(comment.created_at).toLocaleString('zh-CN')}</span>
                          <span>•</span>
                          <a href={`/article/${comment.article.id}`}>{comment.article.title}</a>
                        </div>
                        <button
                          onClick={() => { setDeleteCommentId(comment.id); setShowDeleteCommentConfirm(true); }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.375rem',
                            padding: '0.25rem 0.625rem',
                            backgroundColor: 'transparent',
                            color: '#e53935',
                            border: '1px solid #e53935',
                            borderRadius: 'var(--radius-md)',
                            fontSize: '0.75rem',
                            fontWeight: '500',
                            cursor: 'pointer',
                            transition: 'all 0.3s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#e53935';
                            e.currentTarget.style.color = 'white';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.color = '#e53935';
                          }}
                        >
                          <span>🗑️</span>
                          <span>删除</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          
        </div>
        
        <div className="profile-actions" style={{ marginTop: '2rem' }}>
          {userDetails.is_staff && (
            <button 
              className="btn btn-primary"
              onClick={() => router.push('/admin')}
              style={{ marginRight: '1rem' }}
            >
              管理后台
            </button>
          )}
          <button
            className="btn btn-secondary"
            onClick={logout}
          >
            退出登录
          </button>
        </div>
      </div>

      {/* 删除确认对话框 */}
      {showDeleteConfirm && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.4)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '2.5rem',
            maxWidth: '420px',
            width: '90%',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.15)',
            animation: 'fadeIn 0.2s ease'
          }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              backgroundColor: '#ffebee',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1.25rem',
              fontSize: '1.5rem'
            }}>
              🗑️
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-primary)' }}>
              确认删除文章
            </h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '0.9375rem', lineHeight: '1.6' }}>
              删除后将无法恢复，确定要删除这篇文章吗？
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                onClick={() => { setShowDeleteConfirm(false); setDeleteArticleId(null); }}
                style={{
                  padding: '0.625rem 1.25rem',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  transition: 'all 0.3s ease'
                }}
              >
                取消
              </button>
              <button
                onClick={handleDeleteArticle}
                style={{
                  padding: '0.625rem 1.25rem',
                  backgroundColor: '#e53935',
                  color: 'white',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  transition: 'all 0.3s ease'
                }}
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 删除评论确认对话框 */}
      {showDeleteCommentConfirm && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.4)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '2.5rem',
            maxWidth: '420px',
            width: '90%',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.15)',
            animation: 'fadeIn 0.2s ease'
          }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              backgroundColor: '#ffebee',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1.25rem',
              fontSize: '1.5rem'
            }}>
              🗑️
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-primary)' }}>
              确认删除评论
            </h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '0.9375rem', lineHeight: '1.6' }}>
              删除后将无法恢复，确定要删除这条评论吗？
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                onClick={() => { setShowDeleteCommentConfirm(false); setDeleteCommentId(null); }}
                style={{
                  padding: '0.625rem 1.25rem',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  transition: 'all 0.3s ease'
                }}
              >
                取消
              </button>
              <button
                onClick={handleDeleteComment}
                style={{
                  padding: '0.625rem 1.25rem',
                  backgroundColor: '#e53935',
                  color: 'white',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  transition: 'all 0.3s ease'
                }}
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default MyPage;