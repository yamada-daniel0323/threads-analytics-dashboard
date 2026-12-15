import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useNextAuth } from '../../../hooks/useNextAuth';
import SessionExpiryWarning from '../SessionExpiryWarning';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'USER' | 'ADMIN';
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requiredRole }) => {
  const { user, isLoading } = useNextAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        // 未認証の場合はログインページにリダイレクト
        router.push('/auth/login');
        return;
      }

      if (requiredRole && user.role !== requiredRole) {
        // 権限が不足している場合は適切なページにリダイレクト
        // ただし、管理者は全てのページにアクセス可能
        if (user.role === 'ADMIN') {
          // 管理者は全てのページにアクセス可能なので、リダイレクトしない
        } else if (requiredRole === 'ADMIN') {
          // 一般ユーザーが管理者ページにアクセスしようとした場合
          router.push('/user');
          return;
        }
      }
    }
  }, [user, isLoading, router, requiredRole]);

  // ローディング中の表示
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">読み込み中...</p>
        </div>
      </div>
    );
  }

  // 認証されていない場合は何も表示しない（リダイレクト処理中）
  if (!user) {
    return null;
  }

  // 権限が不足している場合は何も表示しない（リダイレクト処理中）
  // ただし、管理者は全てのページにアクセス可能
  if (requiredRole && user.role !== requiredRole && user.role !== 'ADMIN') {
    return null;
  }

  // 認証済みかつ権限が適切な場合は子コンポーネントを表示
  return (
    <>
      <SessionExpiryWarning />
      {children}
    </>
  );
};

export default ProtectedRoute;