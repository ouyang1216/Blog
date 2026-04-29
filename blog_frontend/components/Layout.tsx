import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useUserStore } from '../store/userStore';

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useUserStore();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [currentYear, setCurrentYear] = useState(2026); // 固定初始值，避免水合错误

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll);
    
    // 在客户端渲染后更新年份
    setCurrentYear(new Date().getFullYear());
    
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* 导航栏 */}
      <nav className={`navbar ${isScrolled ? 'scrolled' : ''}`}>
        <div className="nav-container">
          <Link href="/" className="nav-brand">
            <span>Tech</span>Blog
          </Link>
          
          {/* 移动端菜单按钮 */}
          <button 
            className="mobile-menu-btn"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? '✕' : '☰'}
          </button>
          
          {/* 导航菜单 */}
          <ul className={`nav-menu ${isMobileMenuOpen ? 'active' : ''}`}>
            <li>
              <Link href="/" className="nav-link">
                首页
              </Link>
            </li>
            <li>
              <Link href="/category" className="nav-link">
                分类
              </Link>
            </li>
            <li>
              <Link href="/search" className="nav-link">
                搜索
              </Link>
            </li>
            {user ? (
              <>
                <li>
                  <Link href="/profile" className="nav-link">
                    我的
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="nav-link">
                    管理
                  </Link>
                </li>
                <li>
                  <button onClick={handleLogout} className="nav-link">
                    退出
                  </button>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link href="/login" className="nav-link">
                    登录
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="nav-link">
                    注册
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </nav>

      {/* 主内容区域 */}
      <main className="flex-grow">
        <div className="main-container">
          {children}
        </div>
      </main>

      {/* 页脚 */}
      <footer className="footer">
        <div className="footer-container">
          <div className="footer-column">
            <h3><span>Tech</span>Blog</h3>
            <p>一个充满科技感的个人博客平台，分享技术见解和生活感悟。</p>
          </div>
          <div className="footer-column">
            <h3>快速链接</h3>
            <ul>
              <li><Link href="/">首页</Link></li>
              <li><Link href="/category">分类</Link></li>
              <li><Link href="/search">搜索</Link></li>
              <li><Link href="/admin">管理</Link></li>
            </ul>
          </div>
          <div className="footer-column">
            <h3>联系我</h3>
            <p>邮箱：contact@techblog.com</p>
            <p>GitHub：github.com/techblog</p>
            <p>Twitter：@techblog</p>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; {currentYear} TechBlog. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Layout;