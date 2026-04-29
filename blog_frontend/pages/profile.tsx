import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '../components/Layout';
import { useUserStore } from '../store/userStore';
import api, { cachedApi, deleteArticle, getMyLikes, getMyCollections, toggleLike, toggleCollect } from '../utils/api';

interface Article {
  id: number;
  title: string;
  created_at: string;
  views: number;
  likes: number;
}

interface Follow {
  id: number;
  follower: {
    id: number;
    username: string;
  };
  following: {
    id: number;
    username: string;
  };
  created_at: string;
}

interface Notification {
  id: number;
  type: string;
  content: string;
  is_read: boolean;
  created_at: string;
  actor: {
    id: number;
    username: string;
  };
}

const Profile: React.FC = () => {
  const router = useRouter();
  const { user, logout, updateUser } = useUserStore();
  const [userDetails, setUserDetails] = useState<any>(null);
  const [userArticles, setUserArticles] = useState<Article[]>([]);
  const [following, setFollowing] = useState<Follow[]>([]);
  const [followers, setFollowers] = useState<Follow[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [editFormData, setEditFormData] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteArticleId, setDeleteArticleId] = useState<number | null>(null);
  const [likedArticles, setLikedArticles] = useState<any[]>([]);
  const [collectedArticles, setCollectedArticles] = useState<any[]>([]);
  const [activeContentTab, setActiveContentTab] = useState<'articles' | 'likes' | 'favorites' | 'following' | 'followers' | 'notifications'>('articles');
  const [totalArticleCount, setTotalArticleCount] = useState(0);

  useEffect(() => {
    // 检查用户是否登录
    if (!user) {
      router.push('/login');
      return;
    }

    const fetchUserDetails = async () => {
      try {
        const response = await cachedApi.get(`/api/user/users/${user.id}/`);
        setUserDetails(response.data);
        setEditFormData({
          username: response.data.username,
          email: response.data.email,
          password: ''
        });
      } catch (error) {
        console.error('Failed to fetch user details:', error);
        setError('获取用户信息失败');
      }
    };

    const fetchUserArticles = async () => {
      try {
        const response = await api.get(`/api/article/articles/?author=${user.id}`);
        setUserArticles(response.data.results || []);
        setTotalArticleCount(response.data.count || 0);
      } catch (error) {
        console.error('Failed to fetch user articles:', error);
      }
    };

    const fetchFollowing = async () => {
      try {
        const response = await cachedApi.get('/api/user/users/following/');
        setFollowing(response.data || []);
      } catch (error) {
        console.error('Failed to fetch following:', error);
      }
    };

    const fetchFollowers = async () => {
      try {
        const response = await cachedApi.get('/api/user/users/followers/');
        setFollowers(response.data || []);
      } catch (error) {
        console.error('Failed to fetch followers:', error);
      }
    };

    const fetchNotifications = async () => {
      try {
        const response = await cachedApi.get('/api/user/users/notifications/');
        setNotifications(response.data || []);
      } catch (error) {
        console.error('Failed to fetch notifications:', error);
      }
    };

    const fetchLikedArticles = async () => {
      try {
        const data = await getMyLikes();
        setLikedArticles(data);
      } catch (error) {
        console.error('Failed to fetch liked articles:', error);
      }
    };

    const fetchCollectedArticles = async () => {
      try {
        const data = await getMyCollections();
        setCollectedArticles(data);
      } catch (error) {
        console.error('Failed to fetch collected articles:', error);
      }
    };

    const fetchData = async () => {
      await Promise.all([
        fetchUserDetails(),
        fetchUserArticles(),
        fetchFollowing(),
        fetchFollowers(),
        fetchNotifications(),
        fetchLikedArticles(),
        fetchCollectedArticles()
      ]);
      setLoading(false);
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

  const handleMarkNotificationRead = async (notificationId: number) => {
    try {
      await cachedApi.post('/api/user/users/mark_notification_read/', {
        notification_id: notificationId
      });
      setNotifications(prev => prev.map(notification =>
        notification.id === notificationId ? { ...notification, is_read: true } : notification
      ));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await cachedApi.post('/api/user/users/mark_all_read/');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setSuccess('已全部标记为已读');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const handleUnfollow = async (userId: number) => {
    try {
      await cachedApi.post('/api/user/users/unfollow/', { following_id: userId });
      setFollowing(prev => prev.filter(f => f.following.id !== userId));
      setSuccess('已取消关注');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to unfollow:', error);
      setError('取消关注失败');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleFollowBack = async (userId: number) => {
    try {
      await cachedApi.post('/api/user/users/follow/', { following: userId });
      // 刷新关注列表
      const response = await cachedApi.get('/api/user/users/following/');
      setFollowing(response.data || []);
      setSuccess('关注成功');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to follow:', error);
      setError('关注失败');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleDeleteArticle = async () => {
    if (!deleteArticleId) return;

    try {
      await deleteArticle(deleteArticleId);
      setUserArticles(prev => prev.filter(a => a.id !== deleteArticleId));
      setTotalArticleCount(prev => prev - 1);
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

  const handleUnlike = async (articleId: number) => {
    try {
      await toggleLike(articleId);
      setLikedArticles(prev => prev.filter((a: any) => a.id !== articleId));
      setSuccess('已取消点赞');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to unlike article:', error);
      setError('取消点赞失败，请重试');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleUncollect = async (articleId: number) => {
    try {
      await toggleCollect(articleId);
      setCollectedArticles(prev => prev.filter((a: any) => a.id !== articleId));
      setSuccess('已取消收藏');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to uncollect article:', error);
      setError('取消收藏失败，请重试');
      setTimeout(() => setError(null), 3000);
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
        <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
          <h2>用户信息不存在</h2>
          <p style={{ color: 'var(--text-secondary)' }}>抱歉，无法获取用户信息。</p>
          <button 
            onClick={() => router.push('/login')}
            style={{ 
              marginTop: '1rem', 
              padding: '0.75rem 1.5rem', 
              backgroundColor: 'var(--accent-primary)', 
              color: 'white', 
              border: 'none', 
              borderRadius: 'var(--radius-md)',
              cursor: 'pointer'
            }}
          >
            重新登录
          </button>
        </div>
      </Layout>
    );
  }

  const unreadNotificationsCount = notifications.filter(n => !n.is_read).length;

  return (
    <Layout>
      <div className="profile-page">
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
        {/* 页面标题 */}
        <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>个人中心</h1>
          <p style={{ color: 'var(--text-secondary)' }}>管理您的个人信息和内容</p>
        </div>

        {/* 提示信息 */}
        {error && (
          <div style={{ 
            padding: '1rem', 
            marginBottom: '1.5rem', 
            backgroundColor: '#ffebee', 
            color: '#c62828', 
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>{error}</span>
            <button 
              onClick={() => setError(null)}
              style={{ 
                background: 'none', 
                border: 'none', 
                fontSize: '1.2rem', 
                cursor: 'pointer',
                color: '#c62828'
              }}
            >
              ×
            </button>
          </div>
        )}
        {success && (
          <div style={{ 
            padding: '1rem', 
            marginBottom: '1.5rem', 
            backgroundColor: '#e8f5e8', 
            color: '#2e7d32', 
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>{success}</span>
            <button 
              onClick={() => setSuccess(null)}
              style={{ 
                background: 'none', 
                border: 'none', 
                fontSize: '1.2rem', 
                cursor: 'pointer',
                color: '#2e7d32'
              }}
            >
              ×
            </button>
          </div>
        )}

        {/* 用户信息卡片 */}
        <div style={{ 
          background: 'white', 
          borderRadius: 'var(--radius-lg)', 
          padding: '2rem', 
          marginBottom: '2rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '600' }}>个人信息</h2>
            <button 
              onClick={() => setShowEditForm(!showEditForm)}
              style={{ 
                padding: '0.5rem 1rem', 
                backgroundColor: 'var(--accent-primary)', 
                color: 'white', 
                border: 'none', 
                borderRadius: 'var(--radius-md)',
                cursor: 'pointer',
                fontSize: '0.875rem'
              }}
            >
              {showEditForm ? '取消' : '编辑信息'}
            </button>
          </div>

          {showEditForm ? (
            <form onSubmit={handleUpdateUser}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div>
                  <label style={{ 
                    display: 'block', 
                    marginBottom: '0.5rem', 
                    fontWeight: '500',
                    fontSize: '0.875rem'
                  }}>用户名</label>
                  <input
                    type="text"
                    name="username"
                    value={editFormData.username}
                    onChange={handleInputChange}
                    required
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid #e2e8f0',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '1rem'
                    }}
                  />
                </div>
                <div>
                  <label style={{ 
                    display: 'block', 
                    marginBottom: '0.5rem', 
                    fontWeight: '500',
                    fontSize: '0.875rem'
                  }}>邮箱</label>
                  <input
                    type="email"
                    name="email"
                    value={editFormData.email}
                    onChange={handleInputChange}
                    required
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid #e2e8f0',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '1rem'
                    }}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ 
                    display: 'block', 
                    marginBottom: '0.5rem', 
                    fontWeight: '500',
                    fontSize: '0.875rem'
                  }}>密码 (留空表示不修改)</label>
                  <input
                    type="password"
                    name="password"
                    value={editFormData.password}
                    onChange={handleInputChange}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid #e2e8f0',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '1rem'
                    }}
                  />
                </div>
              </div>
              <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button 
                  type="submit" 
                  disabled={saving}
                  style={{
                    padding: '0.75rem 1.5rem',
                    backgroundColor: 'var(--accent-primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    cursor: saving ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    opacity: saving ? 0.7 : 1
                  }}
                >
                  {saving ? '保存中...' : '保存'}
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div style={{ padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>用户名</p>
                <p style={{ fontWeight: '500' }}>{userDetails.username}</p>
              </div>
              <div style={{ padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>邮箱</p>
                <p style={{ fontWeight: '500' }}>{userDetails.email}</p>
              </div>
              <div style={{ padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>注册时间</p>
                <p style={{ fontWeight: '500' }}>{userDetails.date_joined ? new Date(userDetails.date_joined).toLocaleString('zh-CN') : '未知'}</p>
              </div>
              <div style={{ padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>最后登录</p>
                <p style={{ fontWeight: '500' }}>{userDetails.last_login ? new Date(userDetails.last_login).toLocaleString('zh-CN') : '从未登录'}</p>
              </div>
              <div style={{ padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>用户角色</p>
                <p style={{ fontWeight: '500' }}>{userDetails.is_staff ? '管理员' : '普通用户'}</p>
              </div>
              <div style={{ padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>账户状态</p>
                <p style={{ fontWeight: '500' }}>{userDetails.is_active ? '活跃' : '禁用'}</p>
              </div>
            </div>
          )}
        </div>

        {/* 统计信息卡片 */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
          gap: '1.5rem', 
          marginBottom: '2rem'
        }}>
          <div style={{
            background: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '1.5rem',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
            textAlign: 'center',
            cursor: 'pointer'
          }}
            onClick={() => setActiveContentTab('articles')}
          >
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem' }}>{totalArticleCount}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>我的文章</p>
          </div>
          <div style={{
            background: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '1.5rem',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
            textAlign: 'center',
            cursor: 'pointer'
          }}
            onClick={() => setActiveContentTab('following' as any)}
          >
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem' }}>{following.length}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>我关注的</p>
          </div>
          <div style={{
            background: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '1.5rem',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
            textAlign: 'center',
            cursor: 'pointer'
          }}
            onClick={() => setActiveContentTab('followers' as any)}
          >
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem' }}>{followers.length}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>我的粉丝</p>
          </div>
          <div style={{
            background: unreadNotificationsCount > 0 ? '#fff8e1' : 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '1.5rem',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
            textAlign: 'center',
            cursor: 'pointer'
          }}
            onClick={() => setActiveContentTab('notifications' as any)}
          >
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem', color: unreadNotificationsCount > 0 ? '#f57c00' : 'inherit' }}>{unreadNotificationsCount}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>未读通知</p>
          </div>
          <div style={{
            background: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '1.5rem',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
            textAlign: 'center',
            cursor: 'pointer'
          }}
            onClick={() => setActiveContentTab('likes')}
          >
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem' }}>{likedArticles.length}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>我的点赞</p>
          </div>
          <div style={{
            background: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '1.5rem',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
            textAlign: 'center',
            cursor: 'pointer'
          }}
            onClick={() => setActiveContentTab('favorites')}
          >
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem' }}>{collectedArticles.length}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>我的收藏</p>
          </div>
        </div>

        {/* 内容区域 */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
          {/* 左侧内容 */}
          <div>
            {/* 我的文章/点赞/收藏 - 标签切换 */}
            <div style={{
              background: 'white',
              borderRadius: 'var(--radius-lg)',
              padding: '2rem',
              marginBottom: '2rem',
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)'
            }}>
              {/* 标签按钮 */}
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '1rem', flexWrap: 'wrap' }}>
                {[
                  { key: 'articles' as const, label: '我的文章', count: totalArticleCount },
                  { key: 'likes' as const, label: '我的点赞', count: likedArticles.length },
                  { key: 'favorites' as const, label: '我的收藏', count: collectedArticles.length },
                  { key: 'following' as const, label: '我关注的', count: following.length },
                  { key: 'followers' as const, label: '我的粉丝', count: followers.length },
                  { key: 'notifications' as const, label: '通知', count: unreadNotificationsCount, highlight: unreadNotificationsCount > 0 },
                ].map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveContentTab(tab.key)}
                    style={{
                      padding: '0.5rem 1.25rem',
                      backgroundColor: activeContentTab === tab.key ? 'var(--accent-primary)' : (tab as any).highlight ? '#fff8e1' : 'var(--bg-secondary)',
                      color: activeContentTab === tab.key ? 'white' : (tab as any).highlight ? '#f57c00' : 'var(--text-primary)',
                      border: activeContentTab === tab.key ? 'none' : (tab as any).highlight ? '1px solid #ffcc02' : 'none',
                      borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                      fontWeight: '500',
                      transition: 'all 0.2s'
                    }}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>

              {/* 我的文章 */}
              {activeContentTab === 'articles' && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
                  <button
                    onClick={() => router.push('/article/create')}
                    style={{
                      padding: '0.5rem 1.25rem',
                      backgroundColor: 'var(--accent-primary)',
                      color: 'white',
                      border: 'none',
                      borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                      fontWeight: '500',
                      transition: 'all 0.2s'
                    }}
                  >
                    + 新建文章
                  </button>
                </div>
              )}
              {activeContentTab === 'articles' && (
                userArticles.length === 0 ? (
                  <div style={{
                    padding: '2rem',
                    textAlign: 'center',
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-md)'
                  }}>
                    <p style={{ color: 'var(--text-secondary)' }}>您还没有发布过文章</p>
                    <button
                      onClick={() => router.push('/article/create')}
                      style={{
                        marginTop: '1rem',
                        padding: '0.75rem 1.5rem',
                        backgroundColor: 'var(--accent-primary)',
                        color: 'white',
                        border: 'none',
                        borderRadius: 'var(--radius-md)',
                        cursor: 'pointer'
                      }}
                    >
                      发布文章
                    </button>
                  </div>
                ) : (
                  <div>
                    {userArticles.map((article) => (
                      <div
                        key={article.id}
                        style={{
                          padding: '1.5rem',
                          borderBottom: userArticles.indexOf(article) === userArticles.length - 1 ? 'none' : '1px solid #e2e8f0'
                        }}
                      >
                        <a
                          href={`/article/${article.id}`}
                          style={{ textDecoration: 'none', color: 'var(--text-primary)' }}
                        >
                          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.75rem' }}>
                            {article.title}
                          </h3>
                        </a>
                        <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                          <span>{new Date(article.created_at).toLocaleDateString('zh-CN')}</span>
                          <span>👁️ {article.views} 阅读</span>
                          <span>❤️ {article.likes} 点赞</span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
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
                )
              )}

              {/* 我的点赞 */}
              {activeContentTab === 'likes' && (
                likedArticles.length === 0 ? (
                  <div style={{
                    padding: '2rem',
                    textAlign: 'center',
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-md)'
                  }}>
                    <p style={{ color: 'var(--text-secondary)' }}>您还没有点赞过文章</p>
                  </div>
                ) : (
                  <div>
                    {likedArticles.map((article: any) => (
                      <div
                        key={article.id}
                        style={{
                          padding: '1.5rem',
                          borderBottom: likedArticles.indexOf(article) === likedArticles.length - 1 ? 'none' : '1px solid #e2e8f0'
                        }}
                      >
                        <a
                          href={`/article/${article.id}`}
                          style={{ textDecoration: 'none', color: 'var(--text-primary)' }}
                        >
                          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.75rem' }}>
                            {article.title}
                          </h3>
                        </a>
                        <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                          <span>{new Date(article.created_at || article.published_at).toLocaleDateString('zh-CN')}</span>
                          <span>👁️ {article.views || 0} 阅读</span>
                          <span>❤️ {article.likes || 0} 点赞</span>
                          <span>⭐ {article.collect_count || 0} 收藏</span>
                        </div>
                        <button
                          onClick={() => handleUnlike(article.id)}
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
                          <span>💔</span>
                          <span>取消点赞</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )
              )}

              {/* 我的收藏 */}
              {activeContentTab === 'favorites' && (
                collectedArticles.length === 0 ? (
                  <div style={{
                    padding: '2rem',
                    textAlign: 'center',
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-md)'
                  }}>
                    <p style={{ color: 'var(--text-secondary)' }}>您还没有收藏过文章</p>
                  </div>
                ) : (
                  <div>
                    {collectedArticles.map((article: any) => (
                      <div
                        key={article.id}
                        style={{
                          padding: '1.5rem',
                          borderBottom: collectedArticles.indexOf(article) === collectedArticles.length - 1 ? 'none' : '1px solid #e2e8f0'
                        }}
                      >
                        <a
                          href={`/article/${article.id}`}
                          style={{ textDecoration: 'none', color: 'var(--text-primary)' }}
                        >
                          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.75rem' }}>
                            {article.title}
                          </h3>
                        </a>
                        <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                          <span>{new Date(article.created_at || article.published_at).toLocaleDateString('zh-CN')}</span>
                          <span>👁️ {article.views || 0} 阅读</span>
                          <span>❤️ {article.likes || 0} 点赞</span>
                          <span>⭐ {article.collect_count || 0} 收藏</span>
                        </div>
                        <button
                          onClick={() => handleUncollect(article.id)}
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
                          <span>取消收藏</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )
              )}

              {/* 我关注的 */}
              {activeContentTab === 'following' && (
                following.length === 0 ? (
                  <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ color: 'var(--text-secondary)' }}>您还没有关注任何人</p>
                  </div>
                ) : (
                  <div>
                    {following.map((item) => (
                      <div key={item.id} style={{
                        padding: '1rem',
                        borderBottom: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{
                            width: '40px', height: '40px', borderRadius: '50%',
                            backgroundColor: 'var(--accent-primary)', display: 'flex',
                            alignItems: 'center', justifyContent: 'center',
                            color: 'white', fontWeight: 'bold', fontSize: '1rem'
                          }}>
                            {item.following.username.charAt(0).toUpperCase()}
                          </div>
                          <span style={{ fontWeight: '500' }}>{item.following.username}</span>
                        </div>
                        <button
                          onClick={() => handleUnfollow(item.following.id)}
                          style={{
                            padding: '0.375rem 1rem',
                            backgroundColor: '#f0f0f0',
                            border: 'none',
                            borderRadius: 'var(--radius-md)',
                            cursor: 'pointer',
                            fontSize: '0.8125rem',
                            transition: 'all 0.2s'
                          }}
                        >
                          取消关注
                        </button>
                      </div>
                    ))}
                  </div>
                )
              )}

              {/* 我的粉丝 */}
              {activeContentTab === 'followers' && (
                followers.length === 0 ? (
                  <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ color: 'var(--text-secondary)' }}>您还没有粉丝</p>
                  </div>
                ) : (
                  <div>
                    {followers.map((item) => {
                      const isFollowingBack = following.some(f => f.following.id === item.follower.id);
                      return (
                        <div key={item.id} style={{
                          padding: '1rem',
                          borderBottom: '1px solid #e2e8f0',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{
                              width: '40px', height: '40px', borderRadius: '50%',
                              backgroundColor: '#e91e63', display: 'flex',
                              alignItems: 'center', justifyContent: 'center',
                              color: 'white', fontWeight: 'bold', fontSize: '1rem'
                            }}>
                              {item.follower.username.charAt(0).toUpperCase()}
                            </div>
                            <span style={{ fontWeight: '500' }}>{item.follower.username}</span>
                          </div>
                          {!isFollowingBack ? (
                            <button
                              onClick={() => handleFollowBack(item.follower.id)}
                              style={{
                                padding: '0.375rem 1rem',
                                backgroundColor: 'var(--accent-primary)',
                                color: 'white',
                                border: 'none',
                                borderRadius: 'var(--radius-md)',
                                cursor: 'pointer',
                                fontSize: '0.8125rem',
                                transition: 'all 0.2s'
                              }}
                            >
                              回关
                            </button>
                          ) : (
                            <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>互相关注</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {/* 通知 */}
              {activeContentTab === 'notifications' && (
                <div>
                  {unreadNotificationsCount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
                      <button
                        onClick={handleMarkAllRead}
                        style={{
                          padding: '0.375rem 1rem',
                          backgroundColor: 'var(--accent-primary)',
                          color: 'white',
                          border: 'none',
                          borderRadius: 'var(--radius-md)',
                          cursor: 'pointer',
                          fontSize: '0.8125rem'
                        }}
                      >
                        全部标记已读
                      </button>
                    </div>
                  )}
                  {notifications.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                      <p style={{ color: 'var(--text-secondary)' }}>暂无通知</p>
                    </div>
                  ) : (
                    <div>
                      {notifications.map((notification) => {
                        const typeIcon = notification.type === 'like' ? '❤️' :
                                         notification.type === 'collect' ? '⭐' :
                                         notification.type === 'follow' ? '👤' :
                                         notification.type === 'comment' ? '💬' : '🔔';
                        return (
                          <div key={notification.id} style={{
                            padding: '1rem',
                            borderBottom: '1px solid #e2e8f0',
                            backgroundColor: notification.is_read ? 'transparent' : '#fffde7',
                            borderRadius: 'var(--radius-md)',
                            marginBottom: '0.5rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '1rem'
                          }}>
                            <div style={{ display: 'flex', gap: '0.75rem', flex: 1 }}>
                              <span style={{ fontSize: '1.25rem' }}>{typeIcon}</span>
                              <div>
                                <div style={{ marginBottom: '0.25rem', lineHeight: '1.5' }}>{notification.content}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                  {new Date(notification.created_at).toLocaleString('zh-CN')}
                                </div>
                              </div>
                            </div>
                            {!notification.is_read && (
                              <button
                                onClick={() => handleMarkNotificationRead(notification.id)}
                                style={{
                                  padding: '0.25rem 0.75rem',
                                  backgroundColor: '#f0f0f0',
                                  border: 'none',
                                  borderRadius: 'var(--radius-md)',
                                  cursor: 'pointer',
                                  fontSize: '0.75rem',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                标记已读
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 右侧内容 */}
          <div>
            {/* 通知中心 */}
            <div style={{ 
              background: 'white', 
              borderRadius: 'var(--radius-lg)', 
              padding: '2rem',
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
              marginBottom: '2rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.25rem', fontWeight: '600' }}>通知中心</h2>
                {unreadNotificationsCount > 0 && (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span style={{
                      padding: '0.25rem 0.75rem',
                      backgroundColor: '#ffebee',
                      color: '#c62828',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.75rem',
                      fontWeight: '500'
                    }}>
                      {unreadNotificationsCount} 条未读
                    </span>
                    <button
                      onClick={handleMarkAllRead}
                      style={{
                        padding: '0.25rem 0.5rem',
                        backgroundColor: 'var(--accent-primary)',
                        color: 'white',
                        border: 'none',
                        borderRadius: 'var(--radius-md)',
                        cursor: 'pointer',
                        fontSize: '0.6875rem'
                      }}
                    >
                      全部已读
                    </button>
                  </div>
                )}
              </div>
              {notifications.length === 0 ? (
                <div style={{ 
                  padding: '2rem', 
                  textAlign: 'center', 
                  backgroundColor: 'var(--bg-secondary)', 
                  borderRadius: 'var(--radius-md)'
                }}>
                  <p style={{ color: 'var(--text-secondary)' }}>您没有通知</p>
                </div>
              ) : (
                <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                  {notifications.map((notification) => {
                    const typeIcon = notification.type === 'like' ? '❤️' :
                                     notification.type === 'collect' ? '⭐' :
                                     notification.type === 'follow' ? '👤' :
                                     notification.type === 'comment' ? '💬' : '🔔';
                    return (
                      <div
                        key={notification.id}
                        style={{
                          padding: '1rem',
                          borderBottom: '1px solid #e2e8f0',
                          backgroundColor: notification.is_read ? 'transparent' : '#fffde7',
                          borderRadius: 'var(--radius-md)',
                          marginBottom: '0.75rem'
                        }}
                      >
                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                          <span>{typeIcon}</span>
                          <div style={{ flex: 1, lineHeight: '1.5' }}>{notification.content}</div>
                        </div>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.75rem',
                          color: 'var(--text-secondary)'
                        }}>
                          <span>{new Date(notification.created_at).toLocaleString('zh-CN')}</span>
                          {!notification.is_read && (
                            <button
                              onClick={() => handleMarkNotificationRead(notification.id)}
                              style={{
                                padding: '0.25rem 0.75rem',
                                backgroundColor: '#f0f0f0',
                                border: 'none',
                                borderRadius: 'var(--radius-md)',
                                cursor: 'pointer',
                                fontSize: '0.75rem'
                              }}
                            >
                              标记已读
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 操作按钮 */}
            <div style={{ 
              background: 'white', 
              borderRadius: 'var(--radius-lg)', 
              padding: '2rem',
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)'
            }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '1.5rem' }}>快捷操作</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {userDetails.is_staff && (
                  <button 
                    onClick={() => router.push('/admin')}
                    style={{
                      padding: '0.75rem',
                      backgroundColor: 'var(--accent-primary)',
                      color: 'white',
                      border: 'none',
                      borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      fontWeight: '500'
                    }}
                  >
                    管理后台
                  </button>
                )}
                <button 
                  onClick={logout}
                  style={{
                    padding: '0.75rem',
                    backgroundColor: '#f0f0f0',
                    color: 'var(--text-primary)',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                    fontSize: '1rem',
                    fontWeight: '500'
                  }}
                >
                  退出登录
                </button>
              </div>
            </div>
          </div>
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
    </Layout>
  );
};

export default Profile;