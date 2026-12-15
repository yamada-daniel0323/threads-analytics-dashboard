"use client";
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// 認証状態の型定義
interface User {
  id: string;
  email: string;
  role: 'ADMIN' | 'USER';
  name?: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  checkAuth: () => void;
}

// Context作成
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// プロバイダーコンポーネント
interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 認証状態チェック
  const checkAuth = () => {
    try {
      const isAuthenticated = localStorage.getItem('isAuthenticated');
      const userRole = localStorage.getItem('userRole');
      const userEmail = localStorage.getItem('userEmail');
      const userName = localStorage.getItem('userName');

      if (isAuthenticated === 'true' && userRole && userEmail) {
        setUser({
          id: userEmail,
          email: userEmail,
          role: (userRole.toUpperCase() as 'ADMIN' | 'USER'),
          name: userName || undefined
        });
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error('認証チェックエラー:', error);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  // ログイン処理
  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      setIsLoading(true);

      // デモ用の認証ロジック
      if (email === 'admin@example.com' && password === 'admin123') {
        const adminUser: User = {
          id: 'admin',
          email: 'admin@example.com',
          role: 'ADMIN',
          name: '管理者'
        };

        localStorage.setItem('isAuthenticated', 'true');
        localStorage.setItem('userRole', 'admin');
        localStorage.setItem('userEmail', 'admin@example.com');
        localStorage.setItem('userName', '管理者');

        setUser(adminUser);
        return { success: true };
      } else if (email === 'user@example.com' && password === 'user123') {
        const normalUser: User = {
          id: 'user',
          email: 'user@example.com',
          role: 'USER',
          name: '一般ユーザー'
        };

        localStorage.setItem('isAuthenticated', 'true');
        localStorage.setItem('userRole', 'user');
        localStorage.setItem('userEmail', 'user@example.com');
        localStorage.setItem('userName', '一般ユーザー');

        setUser(normalUser);
        return { success: true };
      } else {
        return { success: false, error: 'メールアドレスまたはパスワードが正しくありません' };
      }
    } catch (error) {
      console.error('ログインエラー:', error);
      return { success: false, error: 'ログイン処理中にエラーが発生しました' };
    } finally {
      setIsLoading(false);
    }
  };

  // ログアウト処理
  const logout = () => {
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userName');
    setUser(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/auth/login';
    }
  };

  // 初期化時の認証チェック
  useEffect(() => {
    checkAuth();
  }, []);

  // ルーティング依存のガードは App Router の middleware/各ページで行う
  // ここではルーターAPIを使わず、状態管理のみに責務を限定

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
    checkAuth
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// カスタムフック
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export { AuthContext };