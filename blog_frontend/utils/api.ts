import axios from 'axios';

// API基地址
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000/api';

// 缓存配置
const CACHE_DURATION = 5 * 60 * 1000; // 5分钟缓存

// 创建axios实例
const api = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 检查是否在浏览器环境中
const isBrowser = typeof window !== 'undefined';

// 缓存工具函数
const cache = {
  get: (key: string) => {
    if (!isBrowser) return null;
    
    const item = localStorage.getItem(key);
    if (!item) return null;
    
    try {
      const parsed = JSON.parse(item);
      if (Date.now() > parsed.expiry) {
        localStorage.removeItem(key);
        return null;
      }
      return parsed.data;
    } catch (e) {
      localStorage.removeItem(key);
      return null;
    }
  },
  set: (key: string, data: any) => {
    if (!isBrowser) return;
    
    const item = {
      data,
      expiry: Date.now() + CACHE_DURATION,
    };
    localStorage.setItem(key, JSON.stringify(item));
  },
  remove: (key: string) => {
    if (!isBrowser) return;
    localStorage.removeItem(key);
  },
  clear: () => {
    if (!isBrowser) return;
    
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('api_cache_')) {
        localStorage.removeItem(key);
      }
    });
  },
};

// 请求拦截器，自动添加JWT Token
api.interceptors.request.use(
  (config) => {
    if (isBrowser) {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器，处理错误和自动刷新token
let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

// 处理token刷新
function handleRefreshToken() {
  if (!isBrowser) {
    return Promise.reject(new Error('Cannot refresh token in server environment'));
  }
  
  if (isRefreshing) {
    return new Promise<string>((resolve) => {
      refreshSubscribers.push((token) => {
        resolve(token);
      });
    });
  }
  
  isRefreshing = true;
  const refreshToken = localStorage.getItem('refreshToken');
  
  return api.post('/api/user/users/refresh/', {
    refresh: refreshToken
  })
  .then((response) => {
    const newToken = response.data.access;
    const newRefreshToken = response.data.refresh;
    
    // 保存新token
    localStorage.setItem('token', newToken);
    localStorage.setItem('refreshToken', newRefreshToken);
    
    // 通知所有等待的请求
    refreshSubscribers.forEach((callback) => callback(newToken));
    refreshSubscribers = [];
    
    return newToken;
  })
  .catch((error) => {
    // 刷新失败，跳转到登录页
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    window.location.href = '/login';
    return Promise.reject(error);
  })
  .finally(() => {
    isRefreshing = false;
  });
}

// 响应拦截器，处理错误和缓存
api.interceptors.response.use(
  (response) => {
    // 缓存GET请求的响应
    if (response.config.method === 'get') {
      const cacheKey = `api_cache_${response.config.baseURL}${response.config.url}`;
      cache.set(cacheKey, response.data);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    
    // 处理401错误，尝试刷新token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const newToken = await handleRefreshToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);

// 缓存版API请求函数
export const cachedApi = {
  get: async (url: string, config?: any) => {
    const cacheKey = `api_cache_${API_BASE_URL}${url}`;
    const cachedData = cache.get(cacheKey);
    
    if (cachedData) {
      return { data: cachedData };
    }
    
    const response = await api.get(url, config);
    return response;
  },
  post: (url: string, data?: any, config?: any) => {
    // 清除相关缓存
    if (url.includes('/api/article/articles') || url.includes('/api/article/drafts') || url.includes('/api/comment/comments')) {
      cache.clear();
    }
    return api.post(url, data, config);
  },
  put: (url: string, data?: any, config?: any) => {
    // 清除相关缓存
    if (url.includes('/api/article/articles') || url.includes('/api/article/drafts')) {
      cache.clear();
    }
    return api.put(url, data, config);
  },
  delete: (url: string, config?: any) => {
    // 清除相关缓存
    if (url.includes('/api/article/articles') || url.includes('/api/article/drafts')) {
      cache.clear();
    }
    return api.delete(url, config);
  },
};

// 类型定义
export interface Article {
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

// API 函数
export const getArticles = async (): Promise<Article[]> => {
  const response = await cachedApi.get('/api/article/articles/');
  const results = response.data.results || [];
  return results.map((article: any) => ({
    id: article.id,
    title: article.title,
    created_at: article.published_at || article.created_at,
    view_count: article.views || 0,
    like_count: article.likes || 0,
    comment_count: 0, // 后端没有提供评论数
    content: article.content,
    author: article.author,
    category: article.category,
    tags: article.tags
  }));
};

export const getArticlesByCategory = async (categorySlug: string): Promise<Article[]> => {
  // 对于 'all' 分类，不添加 category 参数
  const url = categorySlug === 'all'
    ? '/api/article/articles/'
    : `/api/article/articles/?category__slug=${categorySlug}`;
  const response = await cachedApi.get(url);
  const results = response.data.results || [];
  return results.map((article: any) => ({
    id: article.id,
    title: article.title,
    created_at: article.published_at || article.created_at,
    view_count: article.views || 0,
    like_count: article.likes || 0,
    comment_count: 0, // 后端没有提供评论数
    content: article.content,
    author: article.author,
    category: article.category,
    tags: article.tags
  }));
};

export const getUsers = async (): Promise<any[]> => {
  const response = await cachedApi.get('/api/user/users/');
  return response.data.results || [];
};

export const login = async (username: string, password: string): Promise<any> => {
  const response = await api.post('/api/user/users/login/', {
    username,
    password
  });
  
  // 保存 token 到 localStorage
  if (isBrowser) {
    localStorage.setItem('token', response.data.access);
    localStorage.setItem('refreshToken', response.data.refresh);
  }
  
  return response.data.user;
};

export const register = async (username: string, email: string, password: string): Promise<any> => {
  const response = await api.post('/api/user/users/register/', {
    username,
    email,
    password,
    password2: password
  });

  return response.data;
};

export const logout = async (): Promise<void> => {
  try {
    await api.post('/api/user/users/logout/');
  } catch (error) {
    console.warn('Logout API call failed:', error);
  } finally {
    if (isBrowser) {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
    }
  }
};

export const searchArticles = async (query: string): Promise<Article[]> => {
  const response = await cachedApi.get(`/api/article/articles/search/?q=${encodeURIComponent(query)}`);
  const results = Array.isArray(response.data) ? response.data : (response.data.results || []);
  return results.map((article: any) => ({
    id: article.id,
    title: article.title,
    created_at: article.published_at || article.created_at,
    view_count: article.views || 0,
    like_count: article.likes || 0,
    comment_count: 0, // 后端没有提供评论数
    content: article.content,
    author: article.author,
    category: article.category,
    tags: article.tags
  }));
};

export const getArticle = async (id: number): Promise<any> => {
  console.log('Fetching article with id:', id);
  // 直接使用 api.get，不使用缓存，确保每次都获取最新的数据
  const response = await api.get(`/api/article/articles/${id}/`);
  console.log('Response data:', response.data);
  
  // 确保返回完整的文章数据对象，与 Article 接口完全匹配
  const article = {
    id: response.data.id || 0,
    title: response.data.title || '未知标题',
    content: response.data.content || '',
    created_at: response.data.published_at || response.data.created_at || new Date().toISOString(),
    updated_at: response.data.updated_at || new Date().toISOString(),
    author: response.data.author || { id: 1, username: 'admin' },
    category: response.data.category || { id: 1, name: '技术', slug: 'tech' },
    tags: response.data.tags || [],
    view_count: response.data.views || 0,
    like_count: response.data.likes || 0,
    comment_count: response.data.comment_count || 0,
    is_collected: response.data.is_collected || false,
    collect_count: response.data.collect_count || 0,
    is_liked: response.data.is_liked || false,
    is_published: response.data.is_published
  };
  
  console.log('Returning complete article:', article);
  return article;
};

export const toggleCollect = async (articleId: number): Promise<any> => {
  const response = await api.post(`/api/article/articles/${articleId}/toggle_collect/`);
  return response.data;
};

export const getMyCollections = async (): Promise<any[]> => {
  const response = await api.get('/api/article/articles/my_collections/');
  return response.data || [];
};

export const getMyLikes = async (): Promise<any[]> => {
  const response = await api.get('/api/article/articles/my_likes/');
  return response.data || [];
};

export const deleteArticle = async (articleId: number): Promise<void> => {
  await api.delete(`/api/article/articles/${articleId}/`);
};

export const toggleLike = async (articleId: number): Promise<any> => {
  const response = await api.post(`/api/article/articles/${articleId}/toggle_like/`);
  return response.data;
};

export const deleteComment = async (commentId: number): Promise<void> => {
  await api.delete(`/api/comment/comments/${commentId}/`);
};

export default api;
