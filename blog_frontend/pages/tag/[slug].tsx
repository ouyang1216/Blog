import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Layout from '../../components/Layout';
import { cachedApi } from '../../utils/api';

interface Article {
  id: number;
  title: string;
  content: string;
  created_at: string;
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

interface Tag {
  id: number;
  name: string;
  slug: string;
  article_count: number;
}

const TagPage: React.FC = () => {
  const router = useRouter();
  const { slug } = router.query;
  const [tag, setTag] = useState<Tag | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (slug) {
      const fetchTagAndArticles = async () => {
        try {
          // 先获取标签信息
          const tagResponse = await cachedApi.get(`/api/article/tags/?slug=${slug}`);
          if (tagResponse.data.results && tagResponse.data.results.length > 0) {
            setTag(tagResponse.data.results[0]);
            
            // 然后获取该标签下的文章
            const articlesResponse = await cachedApi.get(`/api/article/articles/?tags=${tagResponse.data.results[0].id}`);
            setArticles(articlesResponse.data.results || []);
          } else {
            setError('标签不存在');
          }
        } catch (error) {
          console.error('Failed to fetch tag and articles:', error);
          setError('获取标签信息失败');
        } finally {
          setLoading(false);
        }
      };

      fetchTagAndArticles();
    }
  }, [slug]);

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

  if (error) {
    return (
      <Layout>
        <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
          <h2>错误</h2>
          <p>{error}</p>
          <Link href="/" style={{ display: 'inline-block', marginTop: '1rem', padding: '0.75rem 1.5rem', backgroundColor: 'var(--accent-primary)', color: 'white', borderRadius: 'var(--radius-md)' }}>
            返回首页
          </Link>
        </div>
      </Layout>
    );
  }

  if (!tag) {
    return (
      <Layout>
        <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
          <h2>标签不存在</h2>
          <p>抱歉，您访问的标签不存在。</p>
          <Link href="/" style={{ display: 'inline-block', marginTop: '1rem', padding: '0.75rem 1.5rem', backgroundColor: 'var(--accent-primary)', color: 'white', borderRadius: 'var(--radius-md)' }}>
            返回首页
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="tag-page">
        <div style={{ marginBottom: '2rem', padding: '2rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
          <h1>标签：{tag.name}</h1>
          <p style={{ color: 'var(--text-secondary)' }}>{tag.article_count} 篇文章</p>
        </div>

        <div className="article-list">
          {articles.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
              <p>该标签下暂无文章</p>
            </div>
          ) : (
            articles.map((article) => (
              <div key={article.id} className="article-card" style={{ marginBottom: '1.5rem', padding: '1.5rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div className="article-meta" style={{ display: 'flex', gap: '1rem', color: 'var(--text-secondary)' }}>
                    <span>{formatDate(article.created_at)}</span>
                    <span>{article.view_count} 阅读</span>
                  </div>
                </div>
                <Link href={`/article/${article.id}`} style={{ textDecoration: 'none', color: 'var(--text-primary)' }}>
                  <h2 style={{ marginBottom: '1rem', fontSize: '1.5rem' }}>{article.title}</h2>
                </Link>
                <p style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>
                  {article.content.substring(0, 150)}...
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="article-tags" style={{ display: 'flex', gap: '0.5rem' }}>
                    <Link href={`/category/${article.category.slug}`} style={{ padding: '0.25rem 0.75rem', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem' }}>
                      {article.category.name}
                    </Link>
                    {article.tags.map((tag) => (
                      <Link key={tag.id} href={`/tag/${tag.slug}`} style={{ padding: '0.25rem 0.75rem', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem' }}>
                        {tag.name}
                      </Link>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '1rem', color: 'var(--text-secondary)' }}>
                    <span>❤️ {article.like_count}</span>
                    <span>💬 {article.comment_count}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
};

export default TagPage;