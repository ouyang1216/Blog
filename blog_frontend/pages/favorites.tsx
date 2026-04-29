import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Layout from '../components/Layout';
import { getMyCollections } from '../utils/api';
import { useUserStore } from '../store/userStore';

interface Article {
  id: number;
  title: string;
  content: string;
  created_at: string;
  author: {
    id: number;
    username: string;
  };
  view_count: number;
  like_count: number;
  collect_count: number;
}

const Favorites: React.FC = () => {
  const router = useRouter();
  const { user } = useUserStore();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }

    const fetchFavorites = async () => {
      try {
        const data = await getMyCollections();
        setArticles(data);
      } catch (error) {
        console.error('Failed to fetch favorites:', error);
        setError('获取收藏列表失败');
      } finally {
        setLoading(false);
      }
    };

    fetchFavorites();
  }, [user, router]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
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
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '2rem 1.5rem' }}>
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

        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>我的收藏</h1>
          <p style={{ color: 'var(--text-secondary)' }}>共 {articles.length} 篇收藏文章</p>
        </div>

        {error && (
          <div style={{
            padding: '1rem',
            marginBottom: '1.5rem',
            backgroundColor: '#ffebee',
            color: '#c62828',
            borderRadius: 'var(--radius-md)'
          }}>
            {error}
          </div>
        )}

        {articles.length === 0 ? (
          <div style={{
            padding: '4rem 2rem',
            textAlign: 'center',
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: 'var(--radius-lg)'
          }}>
            <p style={{ fontSize: '1.125rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              您还没有收藏任何文章
            </p>
            <Link href="/" style={{
              display: 'inline-block',
              padding: '0.75rem 1.5rem',
              backgroundColor: 'var(--accent-primary)',
              color: 'white',
              borderRadius: 'var(--radius-md)',
              textDecoration: 'none',
              fontSize: '0.875rem'
            }}>
              去发现文章
            </Link>
          </div>
        ) : (
          <div className="article-list">
            {articles.map((article) => (
              <div key={article.id} className="article-card" style={{
                marginBottom: '1.5rem',
                padding: '1.5rem',
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: 'var(--radius-lg)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <div style={{ display: 'flex', gap: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                    <span>{formatDate(article.created_at)}</span>
                    <span>作者：{article.author?.username || '未知'}</span>
                  </div>
                </div>
                <Link href={`/article/${article.id}`} style={{ textDecoration: 'none', color: 'var(--text-primary)' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.75rem' }}>
                    {article.title}
                  </h2>
                </Link>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem', lineHeight: '1.6' }}>
                  {article.content?.substring(0, 150)}...
                </p>
                <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  <span>👁️ {article.view_count || 0} 阅读</span>
                  <span>❤️ {article.like_count || 0} 点赞</span>
                  <span>⭐ {article.collect_count || 0} 收藏</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Favorites;
