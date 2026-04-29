import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Layout from '../../components/Layout';
import { getArticlesByCategory } from '../../utils/api';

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

const Category: React.FC = () => {
  const router = useRouter();
  const { slug } = router.query;
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryName, setCategoryName] = useState('');

  useEffect(() => {
    if (slug) {
      const categorySlug = Array.isArray(slug) ? slug.join('/') : slug;
      const fetchArticles = async () => {
        try {
          const data = await getArticlesByCategory(categorySlug);
          setArticles(data);
          if (data.length > 0) {
            setCategoryName(data[0].category.name);
          } else {
            setCategoryName(categorySlug === 'all' ? '全部文章' : categorySlug);
          }
        } catch (error) {
          console.error('Failed to fetch articles:', error);
        } finally {
          setLoading(false);
        }
      };

      fetchArticles();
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

  return (
    <Layout>
      <div className="category-container">
        <div className="category-header glass">
          <h1>分类：{categoryName}</h1>
          <p className="text-secondary">共 {articles.length} 篇文章</p>
        </div>
        <div className="article-list">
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
      </div>
    </Layout>
  );
};

export default Category;
