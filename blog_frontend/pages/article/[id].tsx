import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Layout from '../../components/Layout';
import { getArticle, cachedApi, toggleCollect, deleteArticle } from '../../utils/api';
import { useUserStore } from '../../store/userStore';

interface Article {
  id: number;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
  author: {
    id: number;
    username: string;
  };
  category: {
    id: number;
    name: string;
    slug: string;
  };
  tags: Array<{
    id: number;
    name: string;
    slug: string;
  }>;
  view_count: number;
  like_count: number;
  comment_count: number;
}

interface Comment {
  id: number;
  content: string;
  created_at: string;
  user: {
    id: number;
    username: string;
  };
  parent: Comment | null;
  replies: Comment[];
  likes: number;
}

interface RelatedArticle {
  id: number;
  title: string;
  created_at: string;
  view_count: number;
  like_count: number;
}

const ArticleDetail: React.FC = () => {
  const router = useRouter();
  const { id } = router.query;
  const articleId = id || (router.isReady ? router.asPath.split('/').pop()?.split('?')[0] : undefined);
  const { user } = useUserStore();
  const [article, setArticle] = useState<any | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [relatedArticles, setRelatedArticles] = useState<RelatedArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentLoading, setCommentLoading] = useState(false);
  const [replyLoading, setReplyLoading] = useState<number | null>(null);
  const [commentContent, setCommentContent] = useState('');
  const [replyContent, setReplyContent] = useState<string>('');
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [liked, setLiked] = useState(false);
  const [collected, setCollected] = useState(false);
  const [following, setFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!router.isReady) return;

    const fetchData = async () => {
      if (articleId && typeof articleId === 'string') {
        try {
          const fetchArticle = async () => {
            try {
              const articleData = await getArticle(Number(articleId));
              setArticle(articleData);
              setCollected(articleData.is_collected || false);
              setLiked(articleData.is_liked || false);
              // 检查是否关注了作者
              if (user && articleData.author?.id && user.id !== articleData.author.id) {
                try {
                  const followingRes = await cachedApi.get('/api/user/users/following/');
                  const followingList = followingRes.data || [];
                  setFollowing(followingList.some((f: any) => f.following?.id === articleData.author.id || f.following === articleData.author.id));
                } catch (e) {
                  // 静默失败
                }
              }
              // 增加阅读量
              try {
                const viewsRes = await cachedApi.post(`/api/article/articles/${articleId}/increase_views/`);
                setArticle(prev => prev ? { ...prev, view_count: viewsRes.data.views } : null);
              } catch (e) {
                // 静默失败
              }
            } catch (error) {
              console.error('Failed to fetch article:', error);
              setError('获取文章失败');
            }
          };

          const fetchComments = async () => {
            try {
              const response = await cachedApi.get(`/api/comment/comments/?article=${articleId}`);
              setComments(response.data.results || []);
              console.log('Comments fetched:', response.data.results || []);
            } catch (error) {
              console.error('Failed to fetch comments:', error);
            }
          };

          const fetchRelatedArticles = async () => {
            try {
              console.log('Before fetching related articles');
              // 直接使用 api.get，不使用缓存
              const response = await cachedApi.get('/api/article/articles/');
              console.log('After fetching related articles, response:', response);
              setRelatedArticles(response.data.results || []);
              console.log('Related articles fetched:', response.data.results || []);
            } catch (error) {
              console.error('Failed to fetch related articles:', error);
              // 即使获取相关文章失败，也继续执行
              setRelatedArticles([]);
            }
          };

          await Promise.all([fetchArticle(), fetchComments(), fetchRelatedArticles()]);
          // 延迟设置 loading 状态，确保 article 状态已经更新
          setTimeout(() => {
            setLoading(false);
            console.log('Loading set to false');
          }, 200);
        } catch (error) {
          console.error('Failed to fetch data:', error);
          setLoading(false);
          setError('获取数据失败');
        }
      } else {
        setLoading(false);
        setError('文章ID无效');
      }
    };

    fetchData();
  }, [router.isReady, articleId]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleLike = async () => {
    if (!user) {
      router.push('/login');
      return;
    }

    if (!article) {
      setError('文章不存在');
      setTimeout(() => setError(null), 3000);
      return;
    }

    try {
      const result = await cachedApi.post(`/api/article/articles/${articleId}/toggle_like/`);
      setLiked(result.data.liked);
      setArticle(prev => prev ? { ...prev, like_count: result.data.likes } : null);
      setSuccess(result.data.message);
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to like article:', error);
      setError('点赞失败，请重试');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleCollect = async () => {
    if (!user) {
      router.push('/login');
      return;
    }

    if (!article) return;

    try {
      const result = await toggleCollect(article.id);
      setCollected(result.collected);
      setArticle(prev => prev ? {
        ...prev,
        collect_count: result.collected ? prev.collect_count + 1 : prev.collect_count - 1
      } : null);
      setSuccess(result.message);
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to toggle collect:', error);
      setError('操作失败，请重试');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleFollow = async () => {
    if (!user) {
      router.push('/login');
      return;
    }

    if (!article?.author?.id) return;

    setFollowLoading(true);
    try {
      if (following) {
        await cachedApi.post('/api/user/users/unfollow/', { following_id: article.author.id });
        setFollowing(false);
        setSuccess('已取消关注');
      } else {
        await cachedApi.post('/api/user/users/follow/', { following: article.author.id });
        setFollowing(true);
        setSuccess('关注成功');
      }
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to toggle follow:', error);
      setError('操作失败，请重试');
      setTimeout(() => setError(null), 3000);
    } finally {
      setFollowLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!article) return;

    try {
      await deleteArticle(article.id);
      setSuccess('文章删除成功');
      setTimeout(() => router.push('/'), 1500);
    } catch (error) {
      console.error('Failed to delete article:', error);
      setError('删除失败，请重试');
      setTimeout(() => setError(null), 3000);
    } finally {
      setShowDeleteConfirm(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push('/login');
      return;
    }

    if (!article) {
      setError('文章不存在');
      setTimeout(() => setError(null), 3000);
      return;
    }

    if (!commentContent.trim()) {
      return;
    }

    setCommentLoading(true);
    try {
      console.log('Submitting comment...');
      console.log('Article ID:', Number(articleId));
      console.log('Comment content:', commentContent);
      const response = await cachedApi.post('/api/comment/comments/', {
        article: Number(articleId),
        content: commentContent
      });
      console.log('Comment submitted successfully:', response.data);
      setComments([...comments, response.data]);
      setCommentContent('');
      setArticle(prev => prev ? { ...prev, comment_count: prev.comment_count + 1 } : null);
      setSuccess('评论发布成功');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to submit comment:', error);
      setError('评论发布失败，请重试');
      setTimeout(() => setError(null), 3000);
    } finally {
      console.log('Setting commentLoading to false');
      setCommentLoading(false);
    }
  };

  const handleReplySubmit = async (e: React.FormEvent, parentId: number) => {
    e.preventDefault();
    if (!user) {
      router.push('/login');
      return;
    }

    if (!article) {
      setError('文章不存在');
      setTimeout(() => setError(null), 3000);
      return;
    }

    if (!replyContent.trim()) {
      return;
    }

    setReplyLoading(parentId);
    try {
      const response = await cachedApi.post('/api/comment/comments/', {
        article: Number(articleId),
        content: replyContent,
        parent: parentId
      });
      
      // 更新评论列表，添加回复
      const updateComments = (commentList: Comment[]): Comment[] => {
        return commentList.map(comment => {
          if (comment.id === parentId) {
            return {
              ...comment,
              replies: [...(comment.replies || []), response.data]
            };
          }
          if (comment.replies && comment.replies.length > 0) {
            return {
              ...comment,
              replies: updateComments(comment.replies)
            };
          }
          return comment;
        });
      };
      
      setComments(updateComments(comments));
      setReplyContent('');
      setReplyingTo(null);
      setArticle(prev => prev ? { ...prev, comment_count: prev.comment_count + 1 } : null);
      setSuccess('回复发布成功');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      console.error('Failed to submit reply:', error);
      setError('回复发布失败，请重试');
      setTimeout(() => setError(null), 3000);
    } finally {
      setReplyLoading(null);
    }
  };

  console.log('Rendering ArticleDetail, loading:', loading, 'article:', article);

  if (loading) {
    return (
      <Layout>
        <div className="loading">
          <div className="loading-spinner"></div>
        </div>
      </Layout>
    );
  }

  if (!article || article.id === 0) {
    console.log('Article not found, article:', article);
    return (
      <Layout>
        <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
          <h2>文章不存在</h2>
          <p style={{ color: 'var(--text-secondary)' }}>抱歉，您访问的文章不存在或已被删除。</p>
          <Link href="/" style={{ display: 'inline-block', marginTop: '1rem', padding: '0.75rem 1.5rem', backgroundColor: 'var(--accent-primary)', color: 'white', borderRadius: 'var(--radius-md)', textDecoration: 'none' }}>
            返回首页
          </Link>
        </div>
      </Layout>
    );
  }

  // 处理文章内容中的图片URL
  const processContent = (content: string) => {
    if (!content) return '';
    // 将相对路径的图片URL转换为绝对路径
    return content.replace(/src="\/media\//g, 'src="http://localhost:8000/media/');
  };

  return (
    <Layout>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1.5rem' }}>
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

        {/* 提示信息 */}
        {error && (
          <div style={{ 
            padding: '1rem', 
            marginBottom: '2rem', 
            backgroundColor: '#ffebee', 
            color: '#c62828', 
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.05)'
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
            marginBottom: '2rem', 
            backgroundColor: '#e8f5e8', 
            color: '#2e7d32', 
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.05)'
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

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '3rem' }}>
          {/* 主要内容 */}
          <div>
            {/* 文章卡片 */}
            <div style={{ 
              background: 'white', 
              borderRadius: 'var(--radius-lg)', 
              padding: '3rem',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
              marginBottom: '2rem'
            }}>
              {/* 文章标题 */}
              <h1 style={{
                fontSize: '2.5rem',
                fontWeight: 'bold',
                marginBottom: '2rem',
                lineHeight: '1.3',
                color: 'var(--text-primary)'
              }}>
                {article.title}
              </h1>

              {/* 封面图片 */}
              {article.cover && (
                <div style={{ marginBottom: '2rem' }}>
                  <img
                    src={article.cover}
                    alt={article.title}
                    style={{
                      width: '100%',
                      maxHeight: '400px',
                      objectFit: 'cover',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid #e2e8f0'
                    }}
                  />
                </div>
              )}

              {/* 文章元信息 */}
              <div style={{ 
                display: 'flex', 
                flexWrap: 'wrap', 
                gap: '2rem', 
                marginBottom: '2.5rem',
                fontSize: '0.875rem',
                color: 'var(--text-secondary)',
                paddingBottom: '1.5rem',
                borderBottom: '1px solid #e2e8f0'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>作者：</span>
                  <Link href={`/profile/${article.author.id}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>
                    {article.author.username}
                  </Link>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>发布时间：</span>
                  {formatDate(article.created_at)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>阅读：</span>
                  {article.view_count}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>点赞：</span>
                  {article.like_count}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>评论：</span>
                  {article.comment_count}
                </div>
              </div>

              {/* 分类和标签 */}
              <div style={{ 
                display: 'flex', 
                flexWrap: 'wrap', 
                gap: '1rem', 
                marginBottom: '3rem'
              }}>
                <Link 
                  href={`/category/${article.category.slug}`}
                  style={{
                    padding: '0.5rem 1.25rem',
                    backgroundColor: 'var(--accent-primary)',
                    color: 'white',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.875rem',
                    textDecoration: 'none',
                    transition: 'all 0.3s ease'
                  }}
                >
                  {article.category.name}
                </Link>
                {article.tags.map((tag) => (
                  <Link 
                    key={tag.id} 
                    href={`/tag/${tag.slug}`}
                    style={{
                      padding: '0.5rem 1.25rem',
                      backgroundColor: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.875rem',
                      textDecoration: 'none',
                      transition: 'all 0.3s ease'
                    }}
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>

              {/* 文章内容 */}
              <div style={{ 
                marginBottom: '3rem',
                lineHeight: '1.8',
                fontSize: '1.125rem',
                color: 'var(--text-primary)'
              }}>
                <div dangerouslySetInnerHTML={{ __html: processContent(article.content) }} />
              </div>

              {/* 操作按钮 */}
              <div style={{
                display: 'flex',
                justifyContent: 'center',
                gap: '1rem',
                flexWrap: 'wrap',
                marginBottom: '3rem',
                paddingTop: '2rem',
                borderTop: '1px solid #e2e8f0'
              }}>
                {/* 点赞按钮 */}
                <button
                  onClick={handleLike}
                  disabled={liked}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.75rem 1.5rem',
                    backgroundColor: liked ? '#e91e63' : 'var(--bg-secondary)',
                    color: liked ? 'white' : 'var(--text-primary)',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    cursor: liked ? 'not-allowed' : 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                >
                  <span>❤️</span>
                  <span>{liked ? '已点赞' : '点赞'}</span>
                  <span>{article.like_count}</span>
                </button>

                {/* 收藏按钮 */}
                <button
                  onClick={handleCollect}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.75rem 1.5rem',
                    backgroundColor: collected ? '#ff9800' : 'var(--bg-secondary)',
                    color: collected ? 'white' : 'var(--text-primary)',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                >
                  <span>{collected ? '⭐' : '☆'}</span>
                  <span>{collected ? '已收藏' : '收藏'}</span>
                  <span>{article.collect_count || 0}</span>
                </button>

                {/* 编辑按钮 - 仅作者或管理员可见 */}
                {user && (user.id === article.author?.id || user.is_staff) && (
                  <Link
                    href={`/article/edit/${article.id}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.75rem 1.5rem',
                      backgroundColor: 'var(--accent-primary)',
                      color: 'white',
                      border: 'none',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.875rem',
                      fontWeight: '500',
                      textDecoration: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.3s ease'
                    }}
                  >
                    <span>✏️</span>
                    <span>编辑</span>
                  </Link>
                )}

                {/* 删除按钮 - 仅作者或管理员可见 */}
                {user && (user.id === article.author?.id || user.is_staff) && (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.75rem 1.5rem',
                      backgroundColor: 'transparent',
                      color: '#e53935',
                      border: '1px solid #e53935',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.875rem',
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
                )}
              </div>
            </div>

            {/* 评论区 */}
            <div style={{ 
              background: 'white', 
              borderRadius: 'var(--radius-lg)', 
              padding: '3rem',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)'
            }}>
              <h2 style={{ 
                fontSize: '1.75rem', 
                fontWeight: '600', 
                marginBottom: '2.5rem',
                color: 'var(--text-primary)'
              }}>
                评论 ({article.comment_count})
              </h2>

              {/* 评论表单 */}
              <form onSubmit={handleCommentSubmit} style={{ marginBottom: '3rem' }}>
                <div style={{ marginBottom: '1.5rem' }}>
                  <textarea
                    placeholder="写下你的评论..."
                    value={commentContent}
                    onChange={(e) => setCommentContent(e.target.value)}
                    rows={5}
                    required
                    style={{
                      width: '100%',
                      padding: '1.25rem',
                      border: '1px solid #e2e8f0',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '1rem',
                      resize: 'vertical',
                      transition: 'all 0.3s ease'
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button 
                    type="submit" 
                    disabled={commentLoading}
                    style={{
                    padding: '0.875rem 2rem',
                    backgroundColor: 'var(--accent-primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '1rem',
                    fontWeight: '500',
                    cursor: commentLoading ? 'not-allowed' : 'pointer',
                    opacity: commentLoading ? 0.7 : 1,
                    transition: 'all 0.3s ease'
                  }}
                  >
                    {commentLoading ? '发布中...' : '发布评论'}
                  </button>
                </div>
              </form>

              {/* 评论列表 */}
              <div>
                {comments.length === 0 ? (
                  <div style={{ 
                    padding: '4rem', 
                    textAlign: 'center', 
                    backgroundColor: 'var(--bg-secondary)', 
                    borderRadius: 'var(--radius-md)'
                  }}>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '1.125rem' }}>暂无评论，快来发表第一条评论吧！</p>
                  </div>
                ) : (
                  <div>
                    {comments.map((comment, index) => (
                      <div 
                        key={comment.id} 
                        style={{
                          padding: '2rem',
                          borderBottom: index === comments.length - 1 && !comment.replies?.length ? 'none' : '1px solid #e2e8f0',
                          transition: 'all 0.3s ease'
                        }}
                      >
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          marginBottom: '1.5rem'
                        }}>
                          <span style={{ 
                            fontWeight: '600', 
                            color: 'var(--text-primary)',
                            fontSize: '1.125rem'
                          }}>
                            {comment.user?.username || '未知用户'}
                          </span>
                          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                            <span style={{ 
                              fontSize: '0.875rem', 
                              color: 'var(--text-secondary)'
                            }}>
                              {formatDate(comment.created_at)}
                            </span>
                            <button 
                              onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--accent-primary)',
                                fontSize: '0.875rem',
                                cursor: 'pointer',
                                padding: '0.25rem 0.5rem',
                                borderRadius: 'var(--radius-sm)',
                                transition: 'all 0.3s ease'
                              }}
                            >
                              {replyingTo === comment.id ? '取消回复' : '回复'}
                            </button>
                          </div>
                        </div>
                        <div style={{ 
                          lineHeight: '1.6',
                          color: 'var(--text-primary)',
                          fontSize: '1.05rem',
                          marginBottom: '1rem'
                        }}>
                          {comment.content}
                        </div>
                        
                        {/* 回复表单 */}
                        {replyingTo === comment.id && (
                          <form 
                            onSubmit={(e) => handleReplySubmit(e, comment.id)}
                            style={{
                              margin: '1.5rem 0',
                              padding: '1.5rem',
                              backgroundColor: 'var(--bg-secondary)',
                              borderRadius: 'var(--radius-md)'
                            }}
                          >
                            <div style={{ marginBottom: '1rem' }}>
                              <textarea
                                placeholder={`回复 ${comment.user?.username || '未知用户'}...`}
                                value={replyContent}
                                onChange={(e) => setReplyContent(e.target.value)}
                                rows={3}
                                required
                                style={{
                                  width: '100%',
                                  padding: '1rem',
                                  border: '1px solid #e2e8f0',
                                  borderRadius: 'var(--radius-md)',
                                  fontSize: '0.875rem',
                                  resize: 'vertical',
                                  transition: 'all 0.3s ease'
                                }}
                              />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                              <button 
                                type="submit" 
                                disabled={replyLoading === comment.id}
                                style={{
                                  padding: '0.625rem 1.5rem',
                                  backgroundColor: 'var(--accent-primary)',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: 'var(--radius-md)',
                                  fontSize: '0.875rem',
                                  fontWeight: '500',
                                  cursor: replyLoading === comment.id ? 'not-allowed' : 'pointer',
                                  opacity: replyLoading === comment.id ? 0.7 : 1,
                                  transition: 'all 0.3s ease'
                                }}
                              >
                                {replyLoading === comment.id ? '发布中...' : '发布回复'}
                              </button>
                            </div>
                          </form>
                        )}
                        
                        {/* 回复列表 */}
                        {comment.replies && comment.replies.length > 0 && (
                          <div style={{
                            marginLeft: '2rem',
                            marginTop: '1.5rem',
                            borderLeft: '2px solid #e2e8f0',
                            paddingLeft: '1.5rem'
                          }}>
                            {comment.replies.map((reply, replyIndex) => (
                              <div 
                                key={reply.id} 
                                style={{
                                  padding: '1.5rem 0',
                                  borderBottom: replyIndex === comment.replies!.length - 1 ? 'none' : '1px solid #e2e8f0',
                                  transition: 'all 0.3s ease'
                                }}
                              >
                                <div style={{ 
                                  display: 'flex', 
                                  justifyContent: 'space-between', 
                                  alignItems: 'center', 
                                  marginBottom: '1rem'
                                }}>
                                  <span style={{ 
                                    fontWeight: '500', 
                                    color: 'var(--text-primary)',
                                    fontSize: '1rem'
                                  }}>
                                    {reply.user.username}
                                  </span>
                                  <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                                    <span style={{ 
                                      fontSize: '0.75rem', 
                                      color: 'var(--text-secondary)'
                                    }}>
                                      {formatDate(reply.created_at)}
                                    </span>
                                    <button 
                                      onClick={() => setReplyingTo(replyingTo === reply.id ? null : reply.id)}
                                      style={{
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--accent-primary)',
                                        fontSize: '0.75rem',
                                        cursor: 'pointer',
                                        padding: '0.25rem 0.5rem',
                                        borderRadius: 'var(--radius-sm)',
                                        transition: 'all 0.3s ease'
                                      }}
                                    >
                                      {replyingTo === reply.id ? '取消回复' : '回复'}
                                    </button>
                                  </div>
                                </div>
                                <div style={{ 
                                  lineHeight: '1.5',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.95rem'
                                }}>
                                  {reply.content}
                                </div>
                                
                                {/* 回复的回复表单 */}
                                {replyingTo === reply.id && (
                                  <form 
                                    onSubmit={(e) => handleReplySubmit(e, reply.id)}
                                    style={{
                                      margin: '1rem 0',
                                      padding: '1.25rem',
                                      backgroundColor: 'var(--bg-secondary)',
                                      borderRadius: 'var(--radius-md)'
                                    }}
                                  >
                                    <div style={{ marginBottom: '0.75rem' }}>
                                      <textarea
                                        placeholder={`回复 ${reply.user.username}...`}
                                        value={replyContent}
                                        onChange={(e) => setReplyContent(e.target.value)}
                                        rows={2}
                                        required
                                        style={{
                                          width: '100%',
                                          padding: '0.75rem',
                                          border: '1px solid #e2e8f0',
                                          borderRadius: 'var(--radius-md)',
                                          fontSize: '0.75rem',
                                          resize: 'vertical',
                                          transition: 'all 0.3s ease'
                                        }}
                                      />
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                      <button 
                                        type="submit" 
                                        disabled={replyLoading === reply.id}
                                        style={{
                                        padding: '0.5rem 1.25rem',
                                        backgroundColor: 'var(--accent-primary)',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: 'var(--radius-md)',
                                        fontSize: '0.75rem',
                                        fontWeight: '500',
                                        cursor: replyLoading === reply.id ? 'not-allowed' : 'pointer',
                                        opacity: replyLoading === reply.id ? 0.7 : 1,
                                        transition: 'all 0.3s ease'
                                      }}
                                      >
                                        {replyLoading === reply.id ? '发布中...' : '发布回复'}
                                      </button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 侧边栏 */}
          <div>
            {/* 作者信息 */}
            <div style={{ 
              background: 'white', 
              borderRadius: 'var(--radius-lg)', 
              padding: '2.5rem',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
              marginBottom: '2rem'
            }}>
              <h3 style={{ 
                fontSize: '1.5rem', 
                fontWeight: '600', 
                marginBottom: '1.5rem',
                color: 'var(--text-primary)'
              }}>
                关于作者
              </h3>
              <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  alignItems: 'center',
                  textAlign: 'center'
                }}>
                  <div style={{
                    width: '100px', 
                    height: '100px', 
                    borderRadius: '50%', 
                    backgroundColor: 'var(--accent-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontSize: '2rem',
                    fontWeight: 'bold',
                    marginBottom: '1.5rem',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
                  }}>
                    {article.author?.username?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <h4 style={{ 
                    fontSize: '1.25rem', 
                    fontWeight: '600', 
                    marginBottom: '0.75rem',
                    color: 'var(--text-primary)'
                  }}>
                    {article.author?.username || '未知作者'}
                  </h4>
                <p style={{
                  fontSize: '0.875rem',
                  color: 'var(--text-secondary)',
                  marginBottom: '2rem'
                }}>
                  发布了多篇文章
                </p>
                {user && user.id !== article.author?.id && (
                  <button
                    onClick={handleFollow}
                    disabled={followLoading}
                    style={{
                      padding: '0.75rem 1.5rem',
                      backgroundColor: following ? 'var(--bg-secondary)' : 'var(--accent-primary)',
                      color: following ? 'var(--text-primary)' : 'white',
                      border: following ? '1px solid #e2e8f0' : 'none',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.875rem',
                      cursor: followLoading ? 'not-allowed' : 'pointer',
                      opacity: followLoading ? 0.7 : 1,
                      transition: 'all 0.3s ease'
                    }}
                  >
                    {followLoading ? '处理中...' : (following ? '已关注' : '关注作者')}
                  </button>
                )}
              </div>
            </div>

            {/* 相关推荐 */}
            <div style={{ 
              background: 'white', 
              borderRadius: 'var(--radius-lg)', 
              padding: '2.5rem',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)'
            }}>
              <h3 style={{ 
                fontSize: '1.5rem', 
                fontWeight: '600', 
                marginBottom: '2rem',
                color: 'var(--text-primary)'
              }}>
                相关推荐
              </h3>
              <div>
                {relatedArticles.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '2rem 0' }}>暂无推荐文章</p>
                ) : (
                  <div>
                    {relatedArticles.map((relatedArticle, index) => (
                      <Link 
                        key={relatedArticle.id} 
                        href={`/article/${relatedArticle.id}`}
                        style={{
                          display: 'block',
                          padding: '1.5rem 0',
                          borderBottom: index === relatedArticles.length - 1 ? 'none' : '1px solid #e2e8f0',
                          textDecoration: 'none',
                          color: 'var(--text-primary)',
                          transition: 'all 0.3s ease'
                        }}
                      >
                        <h4 style={{ 
                          fontSize: '1.125rem', 
                          fontWeight: '600', 
                          marginBottom: '0.75rem',
                          lineHeight: '1.4',
                          color: 'var(--text-primary)'
                        }}>
                          {relatedArticle.title}
                        </h4>
                        <div style={{ 
                          display: 'flex', 
                          gap: '1.5rem',
                          fontSize: '0.75rem',
                          color: 'var(--text-secondary)'
                        }}>
                          <span>{new Date(relatedArticle.created_at).toLocaleDateString('zh-CN')}</span>
                          <span>👁️ {relatedArticle.view_count}</span>
                          <span>❤️ {relatedArticle.like_count}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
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
                onClick={() => setShowDeleteConfirm(false)}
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
                onClick={handleDelete}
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

export default ArticleDetail;