import { create } from 'zustand';
import { logout as apiLogout } from '../utils/api';

// 用户类型定义
export interface User {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
  is_staff: boolean;
}

interface UserState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setUser: (user: User) => void;
  updateUser: (user: User) => void;
  setToken: (token: string) => void;
  logout: () => void;
}

// 检查是否在浏览器环境中
const isBrowser = typeof window !== 'undefined';

// 安全获取 localStorage 数据
const getLocalStorageItem = (key: string): string | null => {
  return isBrowser ? localStorage.getItem(key) : null;
};

// 安全设置 localStorage 数据
const setLocalStorageItem = (key: string, value: string): void => {
  if (isBrowser) {
    localStorage.setItem(key, value);
  }
};

// 安全移除 localStorage 数据
const removeLocalStorageItem = (key: string): void => {
  if (isBrowser) {
    localStorage.removeItem(key);
  }
};

// 初始化用户状态
const initUser = () => {
  const userStr = getLocalStorageItem('user');
  if (userStr) {
    try {
      const user = JSON.parse(userStr);
      return user;
    } catch (error) {
      removeLocalStorageItem('user');
      return null;
    }
  }
  return null;
};

// 创建 store 并包含初始化逻辑
export const useUserStore = create<UserState>((set) => ({
  user: null, // 服务器端和客户端初始状态一致
  token: null, // 服务器端和客户端初始状态一致
  isAuthenticated: false, // 服务器端和客户端初始状态一致
  setUser: (user) => {
    setLocalStorageItem('user', JSON.stringify(user));
    set({ user });
  },
  setToken: (token) => {
    setLocalStorageItem('token', token);
    set({ token, isAuthenticated: true });
  },
  updateUser: (user) => {
    setLocalStorageItem('user', JSON.stringify(user));
    set({ user });
  },
  logout: async () => {
    try {
      await apiLogout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      set({ user: null, token: null, isAuthenticated: false });
    }
  },
}));

// 在客户端初始化用户状态
if (isBrowser) {
  const userStr = localStorage.getItem('user');
  const token = localStorage.getItem('token');
  
  if (userStr && token) {
    try {
      const user = JSON.parse(userStr);
      useUserStore.getState().setUser(user);
      useUserStore.getState().setToken(token);
    } catch (error) {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
    }
  }
}
