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

interface Category {
  id: number;
  name: string;
  slug: string;
  article_count: number;
}

const CategoryPage: React.FC = () => {
  const router = useRouter();
  const { slug } = router.query;
  const [category, setCategory] = useState<Category | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (slug) {
      const fetchCategoryAndArticles = async () => {
        try {
          // 处理 'all' 分类的特殊情况
          if (slug === 'all') {
            // 对于 'all' 分类，直接获取所有文章
            const articlesResponse = await cachedApi.get('/api/article/articles/');
            setCategory({ id: 0, name: '全部文章', slug: 'all', article_count: articlesResponse.data.count || 0 });
            setArticles(articlesResponse.data.results || []);
          } else {
            // 其他分类，先获取分类信息
            const categoryResponse = await cachedApi.get(`/api/article/categories/?slug=${slug}`);
            if (categoryResponse.data.results && categoryResponse.data.results.length > 0) {
              setCategory(categoryResponse.data.results[0]);
              
              // 然后获取该分类下的文章
              const articlesResponse = await cachedApi.get(`/api/article/articles/?category=${categoryResponse.data.results[0].id}`);
              setArticles(articlesResponse.data.results || []);
            } else {
              setError('分类不存在');
            }
          }
        } catch (error) {
          console.error('Failed to fetch category and articles:', error);
          setError('获取分类信息失败');
        } finally {
          setLoading(false);
        }
      };

      fetchCategoryAndArticles();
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
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1.5rem' }}>
          <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: 'white', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
            <h2 style={{ fontSize: '1.75rem', marginBottom: '1rem', color: 'var(--text-primary)' }}>错误</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>{error}</p>
            <Link href="/" style={{ display: 'inline-block', padding: '0.875rem 2rem', backgroundColor: 'var(--accent-primary)', color: 'white', borderRadius: 'var(--radius-md)', textDecoration: 'none', transition: 'all 0.3s ease' }}>
              返回首页
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  if (!category) {
    return (
      <Layout>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1.5rem' }}>
          <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: 'white', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
            <h2 style={{ fontSize: '1.75rem', marginBottom: '1rem', color: 'var(--text-primary)' }}>分类不存在</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>抱歉，您访问的分类不存在。</p>
            <Link href="/" style={{ display: 'inline-block', padding: '0.875rem 2rem', backgroundColor: 'var(--accent-primary)', color: 'white', borderRadius: 'var(--radius-md)', textDecoration: 'none', transition: 'all 0.3s ease' }}>
              返回首页
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        {/* 分类标题 */}
        <div style={{ marginBottom: '3rem', padding: '3rem', backgroundColor: 'white', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 'bold', marginBottom: '1rem', color: 'var(--text-primary)' }}>{category.name}</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.125rem' }}>{category.article_count} 篇文章</p>
        </div>

        {/* 文章列表 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {articles.length === 0 ? (
            <div style={{ padding: '4rem', textAlign: 'center', backgroundColor: 'white', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '1.125rem' }}>该分类下暂无文章</p>
            </div>
          ) : (
            articles.map((article) => (
              <div key={article.id} style={{ padding: '2.5rem', backgroundColor: 'white', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)', transition: 'all 0.3s ease' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', gap: '1.5rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                    <span>{formatDate(article.created_at)}</span>
                    <span>{article.view_count} 阅读</span>
                    <span>作者: {article.author.username}</span>
                  </div>
                </div>
                <Link href={`/article/${article.id}`} style={{ textDecoration: 'none', color: 'var(--text-primary)' }}>
                  <h2 style={{ marginBottom: '1.5rem', fontSize: '1.75rem', color: 'var(--text-primary)' }}>{article.title}</h2>
                </Link>
                <p style={{ marginBottom: '2rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
                  {article.content.substring(0, 180)}...
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                    {article.tags.map((tag) => (
                      <Link key={tag.id} href={`/tag/${tag.slug}`} style={{ padding: '0.5rem 1.25rem', backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', textDecoration: 'none', transition: 'all 0.3s ease' }}>
                        {tag.name}
                      </Link>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '1.5rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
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

export default CategoryPage;