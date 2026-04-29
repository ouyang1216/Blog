import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '../components/Layout';
import { getArticles, Article, cachedApi } from '../utils/api';

const Home: React.FC = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const fetchArticles = async () => {
      try {
        const data = await getArticles();
        setArticles(data);
      } catch (error) {
        console.error('Failed to fetch articles:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchArticles();
  }, []);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      setLoading(true);
      const response = await cachedApi.get(`/api/article/articles/?search=${encodeURIComponent(searchQuery)}`);
      setArticles(response.data.results || []);
      setIsSearching(true);
    } catch (error) {
      console.error('Failed to search articles:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClearSearch = async () => {
    try {
      setLoading(true);
      setSearchQuery('');
      const data = await getArticles();
      setArticles(data);
      setIsSearching(false);
    } catch (error) {
      console.error('Failed to fetch articles:', error);
    } finally {
      setLoading(false);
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
      <div className="home-container">
        <div className="hero-section" style={{ marginBottom: '2rem', padding: '3rem 2rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', textAlign: 'center' }}>
          <h1 style={{ marginBottom: '1rem' }}>Welcome to TechBlog</h1>
          <p style={{ fontSize: '1.2rem', maxWidth: '800px', margin: '0 auto', color: 'var(--text-secondary)' }}>
            探索科技前沿，分享技术见解，记录生活感悟
          </p>
        </div>

        {/* 搜索表单 */}
        <div className="search-container" style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="搜索文章..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                flex: 1,
                padding: '0.75rem 1rem',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-primary)'
              }}
            />
            <button 
              type="submit" 
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: 'var(--accent-primary)',
                color: 'white',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                cursor: 'pointer'
              }}
            >
              搜索
            </button>
            {isSearching && (
              <button 
                type="button" 
                onClick={handleClearSearch}
                style={{
                  padding: '0.75rem 1.5rem',
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer'
                }}
              >
                清除
              </button>
            )}
          </form>
        </div>

        <h2>{isSearching ? '搜索结果' : '最新文章'}</h2>
        <div className="article-list">
          {articles.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
              <p>没有找到相关文章</p>
            </div>
          ) : (
            articles.map((article) => (
              <div key={article.id} className="article-card">
                <div className="article-meta">
                  <span>{formatDate(article.created_at)}</span>
                  <span>•</span>
                  <Link href={`/category/${article.category.slug}`} className="article-tag">
                    {article.category.name}
                  </Link>
                  <span>•</span>
                  <span>{article.view_count} 阅读</span>
                </div>
                <Link href={`/article/${article.id}`} className="article-title">
                  {article.title}
                </Link>
                <p className="article-excerpt">
                  {article.content.substring(0, 150)}...
                </p>
                <div className="article-tags">
                  {article.tags.map((tag) => (
                    <Link key={tag.id} href={`/tag/${tag.slug}`} className="article-tag">
                      {tag.name}
                    </Link>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>作者：{article.author.username}</span>
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>❤️ {article.like_count}</span>
                    <span style={{ color: 'var(--text-muted)' }}>💬 {article.comment_count}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {!isSearching && (
          <>
            <h2>热门文章</h2>
            <div className="article-list">
              {[...articles].sort((a, b) => b.view_count - a.view_count).slice(0, 4).map((article) => (
                <div key={article.id} className="article-card">
                  <div className="article-meta">
                    <span>{formatDate(article.created_at)}</span>
                    <span>•</span>
                    <Link href={`/category/${article.category.slug}`} className="article-tag">
                      {article.category.name}
                    </Link>
                    <span>•</span>
                    <span>{article.view_count} 阅读</span>
                  </div>
                  <Link href={`/article/${article.id}`} className="article-title">
                    {article.title}
                  </Link>
                  <p className="article-excerpt">
                    {article.content.substring(0, 150)}...
                  </p>
                  <div className="article-tags">
                    {article.tags.map((tag) => (
                      <Link key={tag.id} href={`/tag/${tag.slug}`} className="article-tag">
                        {tag.name}
                      </Link>
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>作者：{article.author.username}</span>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>❤️ {article.like_count}</span>
                      <span style={{ color: 'var(--text-muted)' }}>💬 {article.comment_count}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </Layout>
  );
};

export default Home;