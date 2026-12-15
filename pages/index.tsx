import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';

const HomePage = () => {
  const router = useRouter();
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status !== 'loading') {
      if (!session) {
        // 未認証の場合はログインページへ
        router.replace('/auth/login');
      } else if (session.user?.role === 'ADMIN') {
        // 管理者の場合は管理者ダッシュボードへ
        router.replace('/admin');
      } else {
        // 一般ユーザーの場合はユーザーダッシュボードへ
        router.replace('/user');
      }
    }
  }, [session, status, router]);

  // ローディング中の表示
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">読み込み中...</p>
        </div>
      </div>
    );
  }

  return null;
};

export default HomePage;