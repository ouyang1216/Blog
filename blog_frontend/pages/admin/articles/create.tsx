import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../../components/Layout';
import { cachedApi } from '../../../utils/api';
import { useUserStore } from '../../../store/userStore';

interface Tag {
  id: number;
  name: string;
  slug: string;
}

const ArticleCreate: React.FC = () => {
  const router = useRouter();
  const { user } = useUserStore();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [isPublished, setIsPublished] = useState(true);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const [categories, setCategories] = useState<any[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // AI ghost text state
  const [ghostText, setGhostText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const eventSourceRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!user || !user.is_staff) {
      router.push('/login');
      return;
    }

    const fetchData = async () => {
      try {
        const [categoriesRes, tagsRes] = await Promise.all([
          cachedApi.get('/api/article/categories/'),
          cachedApi.get('/api/article/tags/')
        ]);
        const cats = categoriesRes.data.results || [];
        setCategories(cats);
        setAllTags(tagsRes.data.results || []);
        if (cats.length > 0 && categoryId === '') {
          setCategoryId(cats[0].id);
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
        setError('获取数据失败，请重试');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, router]);

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCoverFile(file);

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
  };

  const toggleTag = (tagId: number) => {
    setSelectedTagIds(prev =>
      prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId]
    );
  };

  // AI: Cancel generation
  const cancelAi = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.abort();
      eventSourceRef.current = null;
    }
    setGhostText('');
    setAiLoading(false);
  }, []);

  // AI: Start generation via SSE
  const startAi = useCallback(async () => {
    if (!title.trim() || aiLoading) return;
    cancelAi();
    setAiLoading(true);
    setGhostText('');

    const controller = new AbortController();
    eventSourceRef.current = controller;

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/ai/generate/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ title: title.trim() }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text();
        setGhostText(`[错误: ${res.status}]`);
        setAiLoading(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) { setAiLoading(false); return; }
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') break;
          try {
            const parsed = JSON.parse(data);
            if (parsed.error) {
              fullText += `[错误: ${parsed.error}]`;
              setGhostText(fullText);
              break;
            }
            if (parsed.content) {
              fullText += parsed.content;
              setGhostText(fullText);
            }
          } catch {}
        }
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        setGhostText(`[生成失败: ${e.message}]`);
      }
    } finally {
      setAiLoading(false);
      eventSourceRef.current = null;
    }
  }, [title, aiLoading, cancelAi]);

  // AI: Handle title Enter key
  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      startAi();
    }
  };

  // AI: Handle content Tab/Esc keys
  const handleContentKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && ghostText && !aiLoading) {
      e.preventDefault();
      setContent(prev => prev + ghostText);
      setGhostText('');
    } else if (e.key === 'Escape' && (ghostText || aiLoading)) {
      e.preventDefault();
      cancelAi();
    }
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
      }

      const res = await cachedApi.post('/api/article/articles/', submitData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSuccess('文章创建成功');
      const newId = res.data?.id;
      setTimeout(() => router.push(newId ? `/article/${newId}` : '/admin'), 1500);
    } catch (error: any) {
      console.error('Failed to create article:', error);
      const msg = error.response?.data
        ? JSON.stringify(error.response.data)
        : '创建文章失败，请重试';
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
          <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>创建文章</h1>
          <p style={{ color: 'var(--text-secondary)' }}>填写文章信息后点击发布</p>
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
                <span style={{ marginLeft: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  按 Enter 由 AI 生成内容
                </span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setSlug(e.target.value.replace(/[^\w一-鿿]+/g, '-').replace(/^-|-$/g, '').toLowerCase());
                }}
                onKeyDown={handleTitleKeyDown}
                required
                placeholder="请输入文章标题，按 Enter 触发 AI 生成"
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1rem',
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
                placeholder="自动生成，可手动修改"
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1rem',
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
                ref={textareaRef}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onKeyDown={handleContentKeyDown}
                required={!ghostText}
                rows={12}
                placeholder="请输入文章内容，或输入标题后按 Enter 由 AI 生成"
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #d1d5db',
                  borderRadius: '4px',
                  fontSize: '1rem',
                  lineHeight: '1.8',
                  resize: 'vertical',
                  outline: 'none',
                  boxSizing: 'border-box',
                  backgroundColor: '#fff',
                  fontFamily: 'Menlo, Monaco, Consolas, "Courier New", monospace',
                }}
              />
              {/* AI 生成中 loading */}
              {aiLoading && !ghostText && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginTop: '0.375rem',
                  color: '#6b7280',
                  fontSize: '0.75rem'
                }}>
                  <div className="loading-spinner" style={{ width: '12px', height: '12px' }}></div>
                  Generating...
                </div>
              )}
              {/* AI 生成结果预览面板 — PyCharm 风格 */}
              {ghostText && (
                <div style={{
                  marginTop: '0.375rem',
                  border: '1px solid #d1d5db',
                  borderRadius: '4px',
                  backgroundColor: '#fafafa',
                  overflow: 'hidden',
                }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.375rem 0.625rem',
                    backgroundColor: '#f3f4f6',
                    borderBottom: '1px solid #e5e7eb',
                    fontSize: '0.6875rem',
                    color: '#6b7280',
                    fontFamily: 'Menlo, Monaco, Consolas, "Courier New", monospace',
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                      {aiLoading && <div className="loading-spinner" style={{ width: '10px', height: '10px' }}></div>}
                      {aiLoading ? 'Generating...' : 'Suggestion ready'}
                    </span>
                    <span style={{ color: '#9ca3af' }}>
                      Tab accept &nbsp; Esc dismiss
                    </span>
                  </div>
                  <div style={{
                    padding: '0.625rem 0.75rem',
                    fontSize: '0.8125rem',
                    lineHeight: '1.7',
                    color: '#4b5563',
                    maxHeight: '300px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    fontFamily: 'Menlo, Monaco, Consolas, "Courier New", monospace',
                  }}>
                    {ghostText}
                  </div>
                </div>
              )}
            </div>

            {/* 封面图片 */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                封面图片
              </label>
              {coverPreview ? (
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <img
                    src={coverPreview}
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
              {saving ? '发布中...' : '发布文章'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
};

export default ArticleCreate;
