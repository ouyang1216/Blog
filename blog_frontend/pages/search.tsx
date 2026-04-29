import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Layout from '../components/Layout';
import { searchArticles } from '../utils/api';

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

const Search: React.FC = () => {
  const router = useRouter();
  const { q } = router.query;
  const [query, setQuery] = useState(q as string || '');
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchPerformed, setSearchPerformed] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setLoading(true);
      try {
        const data = await searchArticles(query);
        setArticles(data);
        setSearchPerformed(true);
      } catch (error) {
        console.error('Failed to search articles:', error);
      } finally {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (q) {
      handleSearch({ preventDefault: () => {} } as React.FormEvent);
    }
  }, [q]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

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

        <div className="search-container glass">
          <h1>搜索</h1>
        <form onSubmit={handleSearch} className="search-form">
          <input
            type="text"
            className="input"
            placeholder="输入关键词搜索文章..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            搜索
          </button>
        </form>
        
        {loading ? (
          <div className="loading">
            <div className="loading-spinner"></div>
          </div>
        ) : searchPerformed ? (
          <>
            <h2>搜索结果：{query}</h2>
            <p className="text-secondary">共 {articles.length} 篇文章</p>
            <div className="article-list" style={{ marginTop: '2rem' }}>
              {articles.map((article) => (
                <div key={article.id} className="article-card card glass">
                  <div className="card-content">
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
                        <Link key={tag.id} href={`/category/${tag.slug}`} className="article-tag">
                          {tag.name}
                        </Link>
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                      <span className="text-muted">作者：{article.author.username}</span>
                      <div style={{ display: 'flex', gap: '1rem' }}>
                        <span className="text-muted">❤️ {article.like_count}</span>
                        <span className="text-muted">💬 {article.comment_count}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div style={{ marginTop: '2rem', textAlign: 'center' }}>
            <p className="text-secondary">请输入关键词搜索文章</p>
          </div>
        )}
        </div>
      </div>
    </Layout>
  );
};

export default Search;
