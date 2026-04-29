import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../../components/Layout';
import { cachedApi } from '../../../utils/api';
import { useUserStore } from '../../../store/userStore';

interface Tag {
  id: number;
  name: string;
  slug: string;
}

const AdminArticleEdit: React.FC = () => {
  const router = useRouter();
  const { id } = router.query;
  const { user } = useUserStore();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState<number>(1);
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [isPublished, setIsPublished] = useState(true);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [existingCover, setExistingCover] = useState<string | null>(null);
  const [removeCover, setRemoveCover] = useState(false);

  const [categories, setCategories] = useState<any[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!router.isReady || !id) return;

    if (!user || !user.is_staff) {
      router.push('/login');
      return;
    }

    const fetchData = async () => {
      try {
        const [articleRes, categoriesRes, tagsRes] = await Promise.all([
          cachedApi.get(`/api/article/articles/${id}/`),
          cachedApi.get('/api/article/categories/'),
          cachedApi.get('/api/article/tags/')
        ]);

        const article = articleRes.data;
        setTitle(article.title || '');
        setSlug(article.slug || '');
        setContent(article.content || '');
        setCategoryId(article.category?.id || 1);
        setSelectedTagIds(article.tags?.map((t: any) => t.id) || []);
        setIsPublished(article.is_published ?? true);
        setExistingCover(article.cover || null);
        setCategories(categoriesRes.data.results || []);
        setAllTags(tagsRes.data.results || []);
      } catch (error) {
        console.error('Failed to fetch data:', error);
        setError('获取文章数据失败，请重试');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router.isReady, id, user]);

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCoverFile(file);
    setRemoveCover(false);

    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setCoverPreview(null);
    }
  };

  const handleRemoveCover = () => {
    setCoverFile(null);
    setCoverPreview(null);
    setExistingCover(null);
    setRemoveCover(true);
  };

  const toggleTag = (tagId: number) => {
    setSelectedTagIds(prev =>
      prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const submitData = new FormData();
      submitData.append('title', title);
      submitData.append('slug', slug);
      submitData.append('content', content);
      submitData.append('category', categoryId.toString());
      submitData.append('is_published', isPublished ? 'true' : 'false');

      selectedTagIds.forEach(tagId => submitData.append('tags', tagId.toString()));

      if (coverFile) {
        submitData.append('cover', coverFile);
      } else if (removeCover) {
        submitData.append('cover_clear', 'true');
      }

      await cachedApi.put(`/api/article/articles/${id}/`, submitData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSuccess('文章更新成功');
      setTimeout(() => router.push('/admin'), 1500);
    } catch (error: any) {
      console.error('Failed to update article:', error);
      const msg = error.response?.data
        ? JSON.stringify(error.response.data)
        : '更新文章失败，请重试';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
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

        {/* 页面标题 */}
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>编辑文章</h1>
          <p style={{ color: 'var(--text-secondary)' }}>修改文章内容后点击保存</p>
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
            <span style={{ fontSize: '0.875rem' }}>{error}</span>
            <button
              onClick={() => setError(null)}
              style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#c62828' }}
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
            <span style={{ fontSize: '0.875rem' }}>{success}</span>
            <button
              onClick={() => setSuccess(null)}
              style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#2e7d32' }}
            >
              ×
            </button>
          </div>
        )}

        {/* 表单 */}
        <form onSubmit={handleSubmit}>
          <div style={{
            background: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '2rem',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
            marginBottom: '1.5rem'
          }}>
            {/* 标题 */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                文章标题
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="请输入文章标题"
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1rem',
                  transition: 'border-color 0.3s',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* 别名 */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                文章别名 (slug)
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                required
                placeholder="文章别名"
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1rem',
                  transition: 'border-color 0.3s',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* 内容 */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                文章内容
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
                rows={12}
                placeholder="请输入文章内容"
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1rem',
                  lineHeight: '1.8',
                  resize: 'vertical',
                  transition: 'border-color 0.3s',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* 封面图片 */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                封面图片
              </label>
              {(coverPreview || existingCover) && !removeCover ? (
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <img
                    src={coverPreview || existingCover || ''}
                    alt="封面预览"
                    style={{
                      width: '100%',
                      maxWidth: '400px',
                      height: '220px',
                      objectFit: 'cover',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid #e2e8f0'
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    style={{
                      position: 'absolute',
                      top: '0.5rem',
                      right: '0.5rem',
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      backgroundColor: 'rgba(0,0,0,0.6)',
                      color: 'white',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1rem',
                      lineHeight: 1,
                      transition: 'all 0.3s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#e53935'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.6)'; }}
                  >
                    ×
                  </button>
                </div>
              ) : (
                <label
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '100%',
                    maxWidth: '400px',
                    height: '180px',
                    border: '2px dashed #e2e8f0',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    color: 'var(--text-secondary)',
                    fontSize: '0.875rem',
                    gap: '0.5rem'
                  }}
                >
                  <span style={{ fontSize: '2rem' }}>+</span>
                  <span>点击上传封面图片</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverChange}
                    style={{ display: 'none' }}
                  />
                </label>
              )}
            </div>
          </div>

          {/* 分类、标签、状态 */}
          <div style={{
            background: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '2rem',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
            marginBottom: '1.5rem'
          }}>
            {/* 分类 */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                文章分类
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                required
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.875rem',
                  backgroundColor: 'white',
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            {/* 标签 */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                文章标签
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {allTags.map(tag => {
                  const selected = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      style={{
                        padding: '0.375rem 0.875rem',
                        backgroundColor: selected ? 'var(--accent-primary)' : 'white',
                        color: selected ? 'white' : '#4a5568',
                        border: selected ? '1px solid var(--accent-primary)' : '1px solid #cbd5e0',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.8125rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      {tag.name}
                    </button>
                  );
                })}
                {allTags.length === 0 && (
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>暂无可用标签</span>
                )}
              </div>
            </div>

            {/* 状态 */}
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                发布状态
              </label>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setIsPublished(true)}
                  style={{
                    padding: '0.5rem 1.25rem',
                    backgroundColor: isPublished ? '#2e7d32' : 'var(--bg-secondary)',
                    color: isPublished ? 'white' : 'var(--text-primary)',
                    border: isPublished ? '1px solid #2e7d32' : '1px solid #e2e8f0',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  已发布
                </button>
                <button
                  type="button"
                  onClick={() => setIsPublished(false)}
                  style={{
                    padding: '0.5rem 1.25rem',
                    backgroundColor: !isPublished ? '#f57c00' : 'var(--bg-secondary)',
                    color: !isPublished ? 'white' : 'var(--text-primary)',
                    border: !isPublished ? '1px solid #f57c00' : '1px solid #e2e8f0',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  草稿
                </button>
              </div>
            </div>
          </div>

          {/* 操作按钮 */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => router.push('/admin')}
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.875rem',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'all 0.3s ease'
              }}
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: 'var(--accent-primary)',
                color: 'white',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.875rem',
                fontWeight: '500',
                cursor: saving ? 'not-allowed' : 'pointer',
                opacity: saving ? 0.7 : 1,
                transition: 'all 0.3s ease'
              }}
            >
              {saving ? '发布中...' : '发布'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
};

export default AdminArticleEdit;
