import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useEffect } from 'react';
import { isSessionExpired, isSessionNearExpiry } from '../utils/sessionUtils';

// NextAuth用のユーザー型定義
interface NextAuthUser {
  id: string;
  email: string;
  name?: string;
  image?: string;
  role?: 'ADMIN' | 'USER';
}

export const useNextAuth = () => {
  const { data: session, status } = useSession();
  const router = useRouter();

  const user: NextAuthUser | null = session?.user ? {
    id: session.user.id as string,
    email: session.user.email!,
    name: session.user.name || undefined,
    image: session.user.image || undefined,
    role: (session.user as any).role || 'USER',
  } : null;

  const isAuthenticated = !!session;
  const isLoading = status === 'loading';

  const logout = async () => {
    try {
      console.log('ログアウト処理を開始します...');
      // NextAuthの内部ページへのリダイレクトではなく、明示的に画面遷移する
      await signOut({ redirect: false });
      router.push('/auth/login');
      console.log('ログアウト処理が完了しました');
    } catch (error) {
      console.error('ログアウト処理中にエラーが発生しました:', error);
      // エラーが発生した場合でも手動でログインページにリダイレクト
      router.push('/auth/login');
    }
  };

  // ルート保護とリダイレクト処理
  useEffect(() => {
    if (status === 'loading') return; // まだロード中の場合は何もしない

    // セッション期限切れチェック
    if (session && isSessionExpired(session)) {
      console.log('セッションが期限切れです。ログアウトします。');
      // 非リダイレクトでサインアウト後、明示的にログインへ遷移
      signOut({ redirect: false });
      router.push('/auth/login');
      return;
    }

    const currentPath = router.pathname;

    // 認証済みユーザーが認証ページにアクセスした場合のリダイレクト
    if (isAuthenticated && (currentPath === '/auth/login' || currentPath === '/auth/register')) {
      if (user?.role === 'ADMIN') {
        router.push('/admin');
      } else {
        router.push('/user');
      }
      return;
    }

    // 未認証ユーザーが保護されたルートにアクセスした場合
    if (!isAuthenticated) {
      const protectedRoutes = ['/admin', '/user', '/profile'];
      if (protectedRoutes.some(route => currentPath.startsWith(route))) {
        router.push('/auth/login');
        return;
      }
    }

    // 認証済みユーザーのロール別リダイレクト
    if (isAuthenticated && user) {
      // 一般ユーザーが管理者ページにアクセスした場合
      if (currentPath.startsWith('/admin') && user.role !== 'ADMIN') {
        router.push('/user');
        return;
      }

      // 管理者がユーザーページにアクセスした場合（オプション）
      // if (currentPath.startsWith('/user') && user.role === 'ADMIN') {
      //   router.push('/admin');
      //   return;
      // }
    }
  }, [session, status, router, user, isAuthenticated]);

  return {
    user,
    isAuthenticated,
    isLoading,
    isSessionNearExpiry: session ? isSessionNearExpiry(session, 60) : false, // 60分以内に期限切れ
    logout,
    session,
  };
};