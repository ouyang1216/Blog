import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '../../components/Layout';
import { cachedApi } from '../../utils/api';

interface Category {
  id: number;
  name: string;
  slug: string;
  article_count: number;
}

const CategoryListPage: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await cachedApi.get('/api/article/categories/');
        setCategories(response.data.results || []);
      } catch (error) {
        console.error('Failed to fetch categories:', error);
        setError('获取分类列表失败');
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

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
          <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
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

  return (
    <Layout>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        {/* 页面标题 */}
        <div style={{ marginBottom: '3rem', padding: '3rem', backgroundColor: 'white', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 'bold', marginBottom: '1rem', color: 'var(--text-primary)' }}>所有分类</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.125rem' }}>浏览所有文章分类</p>
        </div>

        {/* 分类网格 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '2rem' }}>
          {categories.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', padding: '4rem', textAlign: 'center', backgroundColor: 'white', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '1.125rem' }}>暂无分类</p>
            </div>
          ) : (
            categories.map((category) => (
              <Link 
                key={category.id} 
                href={`/category/${category.slug}`} 
                style={{ 
                  display: 'block', 
                  padding: '2.5rem', 
                  backgroundColor: 'white', 
                  borderRadius: 'var(--radius-lg)', 
                  textDecoration: 'none', 
                  color: 'var(--text-primary)',
                  transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)'
                }}
              >
                <div style={{ marginBottom: '1.5rem', width: '60px', height: '60px', borderRadius: '50%', backgroundColor: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '1.5rem', fontWeight: 'bold' }}>
                  {category.name.charAt(0).toUpperCase()}
                </div>
                <h2 style={{ marginBottom: '1rem', fontSize: '1.5rem', color: 'var(--text-primary)' }}>{category.name}</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>{category.article_count} 篇文章</p>
              </Link>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
};

export default CategoryListPage;