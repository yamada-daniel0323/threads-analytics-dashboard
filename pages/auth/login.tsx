import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { signIn, signOut, getSession, useSession } from 'next-auth/react';
import Link from 'next/link';

// アイコンコンポーネント
const EyeIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const EyeOffIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
  </svg>
);

const UserIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

const LockIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const router = useRouter();
  const { data: session, status } = useSession();

  // セッション状態の変化を監視してリダイレクト
  useEffect(() => {
    console.log('useEffect - 状態確認:', {
      loginSuccess,
      sessionExists: !!session,
      sessionUser: session?.user,
      sessionStatus: status
    });

    if (loginSuccess && session?.user) {
      console.log('useEffect - 完全なセッション情報:', JSON.stringify(session, null, 2));
      console.log('useEffect - ユーザー情報:', JSON.stringify(session.user, null, 2));
      console.log('useEffect - ユーザーロール:', session.user.role);
      console.log('useEffect - ロールの型:', typeof session.user.role);
      console.log('useEffect - ロール比較 (ADMIN):', session.user.role === 'ADMIN');
      
      if (session.user.role === 'ADMIN') {
        console.log('useEffect - 管理者としてリダイレクト: /admin');
        router.push('/admin');
      } else {
        console.log('useEffect - 一般ユーザーとしてリダイレクト: /user');
        console.log('useEffect - 実際のロール値:', `"${session.user.role}"`);
        router.push('/user');
      }
      setLoginSuccess(false);
    }
  }, [session, loginSuccess, router, status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError('メールアドレスまたはパスワードが正しくありません。');
      } else {
        // ログイン成功フラグを設定してuseEffectでリダイレクト処理を行う
        console.log('ログイン成功 - useEffectでのリダイレクトを待機');
        setLoginSuccess(true);
      }
    } catch (error) {
      console.error('ログイン処理中にエラーが発生:', error);
      setError('ログイン処理中にエラーが発生しました。');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      // OAuthは外部認証ページへの遷移が必須。redirect: trueで処理します。
      await signIn('google', {
        redirect: true,
        callbackUrl: '/user', // 既定の遷移先。必要なら/adminに変更可能。
      });
    } catch (error) {
      console.error('Googleログインエラー:', error);
      setError('Googleログインに失敗しました。設定（クライアントID/シークレット、リダイレクトURL）をご確認ください。');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut({ redirect: false });
      console.log('ログアウト完了');
      setLoginSuccess(false);
      setError('');
    } catch (error) {
      console.error('ログアウトエラー:', error);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-50 px-4">
      {/* 背景バブル（カードの背面） */}
      <div className="bubble-bg absolute inset-0 z-0 pointer-events-none">
        {/* 左側：ブランド系（オレンジ） */}
        <div className="bubble bubble--brand" style={{ width: 220, height: 220, top: 60, left: '8%' }} />
        <div className="bubble bubble--brand" style={{ width: 140, height: 140, top: 260, left: '4%', animationDelay: '2s' }} />
        <div className="bubble bubble--brand" style={{ width: 260, height: 260, bottom: 40, left: '10%', animationDelay: '4s' }} />

        {/* 右側：白系（ブルー） */}
        <div className="bubble bubble--white" style={{ width: 200, height: 200, top: 80, right: '8%', animationDelay: '1s' }} />
        <div className="bubble bubble--white" style={{ width: 120, height: 120, bottom: 200, right: '6%', animationDelay: '3s' }} />
        <div className="bubble bubble--white" style={{ width: 240, height: 240, bottom: 60, right: '10%', animationDelay: '5s' }} />
      </div>
      <div className="relative z-10 max-w-5xl w-full bg-white rounded-2xl shadow-md grid grid-cols-2 overflow-hidden">
        <div className="relative z-10 bg-gradient-to-br from-orange-500 to-orange-600 text-white flex flex-col justify-center px-10 py-12">
          <div className="flex items-center space-x-3 mb-6">
            <div className="h-10 w-10 bg-white rounded-md flex items-center justify-center">
              <svg className="h-6 w-6 text-orange-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <div className="text-2xl font-bold">Thrends</div>
              <div className="text-sm opacity-90">The engagement lens for Threads</div>
            </div>
          </div>
          <div className="space-y-1 mb-6">
            <div className="text-xl font-semibold">Threadsで「今、絡むべき人」を見つける</div>
            <div>戦略的リサーチツール</div>
          </div>
          <ul className="space-y-3">
            <li className="flex items-start">
              <svg className="mt-1 h-5 w-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
              <span className="ml-3">成長段階に応じた最適なアカウントを推薦</span>
            </li>
            <li className="flex items-start">
              <svg className="mt-1 h-5 w-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
              <span className="ml-3">アクティブで交流的なユーザーを自動発見</span>
            </li>
            <li className="flex items-start">
              <svg className="mt-1 h-5 w-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
              <span className="ml-3">詳細なフィルタリングで効率的にリサーチ</span>
            </li>
          </ul>
        </div>
        <div className="relative z-10 bg-white px-10 py-12 text-gray-700">
          <h2 className="text-2xl font-bold">ログイン</h2>
          <p className="mt-2 text-sm text-gray-600">アカウントにログインして、リサーチを開始しましょう</p>
          <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700">メールアドレス</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="mt-1 block w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700">パスワード</label>
                <div className="relative mt-1">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    className="block w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2 pr-10 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOffIcon className="h-5 w-5" />
                    ) : (
                      <EyeIcon className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
            {error && (
              <div className="rounded-md bg-red-50 p-3">
                <div className="text-sm text-red-700">{error}</div>
              </div>
            )}
            <div className="flex items-center justify-between">
              <label className="flex items-center text-sm">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded"
                />
                <span className="ml-2 text-gray-700">ログイン状態を保持</span>
              </label>
              <a href="#" className="text-sm font-medium text-orange-600 hover:text-orange-500">パスワードを忘れた方</a>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-2 px-4 text-sm font-medium rounded-md text-white bg-orange-500 hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  ログイン中...
                </div>
              ) : (
                'ログイン'
              )}
            </button>
            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white text-gray-500">または</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center space-x-2 border border-gray-300 bg-white text-black py-2 rounded-md hover:bg-gray-50"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 10.2v3.6h5.1c-.2 1.2-1.5 3.5-5.1 3.5-3 0-5.5-2.5-5.5-5.5S8 6.3 11 6.3c1.7 0 2.9.7 3.6 1.4l2.5-2.5C15.9 3.8 14.1 3 11.9 3 6.9 3 3 6.9 3 12s3.9 9 8.9 9c5.1 0 8.4-3.6 8.4-8.6 0-.6-.1-1-.2-1.4H12z"/>
              </svg>
              <span>Googleでログイン</span>
            </button>
            <div className="text-center text-sm">
              <span className="text-gray-600">アカウントをお持ちでない方は </span>
              <Link href="/auth/register" className="font-medium text-orange-600 hover:text-orange-500">新規登録</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;