import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, Lock, Eye, ArrowRight, User } from 'lucide-react';
import { Input } from '../../ui/Input';
import { Button } from '../../ui/Button';
import { Checkbox } from '../../ui/Checkbox';
import { Label } from '../../ui/Label';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/router';

const SignUpPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!agreed) {
      setError('利用規約とプライバシーポリシーに同意してください。');
      return;
    }
    if (!name.trim()) {
      setError('名前を入力してください。');
      return;
    }
    if (password.length < 8) {
      setError('パスワードは8文字以上で入力してください。');
      return;
    }
    if (password !== confirmPassword) {
      setError('パスワードが一致しません。');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await response.json();

      if (response.ok) {
        const result = await signIn('credentials', {
          email,
          password,
          redirect: false,
        });

        if (result?.error) {
          setError('登録は成功しましたが、ログインに失敗しました。手動でログインしてください。');
        } else {
          router.push('/user');
        }
      } else {
        setError(data?.message || '登録に失敗しました。');
      }
    } catch (err) {
      console.error('登録処理中にエラーが発生:', err);
      setError('登録処理中にエラーが発生しました。');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4">
      <div className="mx-auto max-w-5xl my-20">
        <div className="bg-white rounded-2xl shadow-md grid grid-cols-1 md:grid-cols-2 overflow-hidden">
          {/* 左パネル */}
          <div className="bg-orange-500 text-white px-10 py-12 md:rounded-l-2xl">
            <div className="flex items-center space-x-3 mb-6">
              <div className="h-10 w-10 bg-white rounded-md flex items-center justify-center">
                <svg className="h-6 w-6 text-orange-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <div className="text-2xl font-bold">Thrends</div>
                <div className="text-sm opacity-90">アカウント作成</div>
              </div>
            </div>

            <div className="space-y-1 mb-6">
              <div className="text-xl font-semibold">3ステップで簡単登録</div>
              <div>必要事項を入力して、無料トライアルを開始</div>
            </div>

            <ul className="space-y-5">
              <li className="flex items-start">
                <div className="rounded-full bg-white/20 p-2 text-sm">1</div>
                <div className="ml-3">
                  <div className="font-semibold">アカウント情報</div>
                  <div className="text-sm opacity-90">メールアドレスとパスワードを設定</div>
                </div>
              </li>
              <li className="flex items-start">
                <div className="rounded-full bg-white/20 p-2 text-sm">2</div>
                <div className="ml-3">
                  <div className="font-semibold">プロフィール設定</div>
                  <div className="text-sm opacity-90">Threadsの情報と興味のあるカテゴリ</div>
                </div>
              </li>
              <li className="flex items-start">
                <div className="rounded-full bg-white/20 p-2 text-sm">3</div>
                <div className="ml-3">
                  <div className="font-semibold">お支払い情報</div>
                  <div className="text-sm opacity-90">1日間無料トライアル開始</div>
                </div>
              </li>
            </ul>
          </div>

          {/* 右パネル */}
          <div className="bg-white text-gray-700 px-10 py-12 md:rounded-r-2xl">
            <h2 className="text-xl font-bold">アカウントを作成</h2>
            <p className="mt-2 text-sm text-gray-600">まずは基本的なアカウント情報を入力してください</p>

            <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
              <div className="space-y-4">
                {/* 名前 */}
                <div>
                  <Label htmlFor="name">名前</Label>
                  <div className="relative mt-1">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-gray-400" />
                    </div>
                    <Input
                      id="name"
                      name="name"
                      type="text"
                      placeholder="山田太郎"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>
                {/* メールアドレス */}
                <div>
                  <Label htmlFor="email">メールアドレス</Label>
                  <div className="relative mt-1">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-gray-400" />
                    </div>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="your@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                {/* パスワード */}
                <div>
                  <Label htmlFor="password">パスワード（8文字以上）</Label>
                  <div className="relative mt-1">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-gray-400" />
                    </div>
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="安全なパスワードを入力"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-10"
                      required
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label="パスワード表示切替"
                    >
                      <Eye className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {/* パスワード確認 */}
                <div>
                  <Label htmlFor="confirmPassword">パスワード（確認）</Label>
                  <div className="relative mt-1">
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="もう一度パスワードを入力"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pl-3 pr-10"
                      required
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label="パスワード表示切替"
                    >
                      <Eye className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {/* 同意チェック */}
                <div className="flex items-start">
                  <div className="mt-1">
                    <Checkbox
                      id="agree"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      aria-label="利用規約とプライバシーポリシーに同意"
                    />
                  </div>
                  <div className="ml-3 text-sm text-gray-600">
                    利用規約とプライバシーポリシーに同意します
                    <span className="ml-2">
                      <Link href="/terms" className="text-orange-500 hover:underline">利用規約</Link>
                      <span className="mx-2">・</span>
                      <Link href="/privacy" className="text-orange-500 hover:underline">プライバシーポリシー</Link>
                    </span>
                  </div>
                </div>

                {error && (
                  <p className="text-red-600 mt-2">{error}</p>
              )}
            </div>

            {/* 次へボタン */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="flex items-center justify-center w-full">
                {isLoading ? '登録中...' : '次へ'}
                <ArrowRight className="h-5 w-5 ml-2" />
              </span>
            </Button>
          </form>

            {/* ログインリンク */}
            <p className="mt-6 text-sm text-gray-600">
              すでにアカウントをお持ちの方は{' '}
              <Link href="/auth/login" className="text-orange-500 hover:underline">ログイン</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignUpPage;