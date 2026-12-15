import React, { useState, useEffect } from 'react';
import { Button } from '../../ui/Button';
import { MagnifyingGlassIcon, FunnelIcon, DownloadIcon, TrashIcon } from '../../ui/Icons/index';
import { Bookmark, User } from 'lucide-react';
import Header from '../../common/Header';
import { useNextAuth } from '../../../hooks/useNextAuth';

interface SearchFilters {
  keyword: string;
  categories: string[];
  followerRange: {
    min: number;
    max: number;
  };
}

interface Account {
  id: string;
  name: string;
  username: string;
  title: string;
  bio: string;
  followers: number;
  following?: number;
  category: string;
  avatar?: string;
  url?: string;
  recentPosts?: number;
  avgLikes?: number;
  engagementRate?: number;
  lastPostDate?: string;
  isBookmarked: boolean;
}

interface ApiResponse {
  profiles: Account[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

const SearchPage: React.FC = () => {
  const [filters, setFilters] = useState<SearchFilters>({
    keyword: '',
    categories: [],
    followerRange: { min: 1000, max: 5000 }
  });
  const [sortBy, setSortBy] = useState('followers');
  const [currentPage, setCurrentPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalCount: 0,
    hasNext: false,
    hasPrev: false
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingBookmarks, setPendingBookmarks] = useState<Set<string>>(new Set());

  // 認証情報（user）を先に初期化して、後続の関数や副作用で参照できるようにする
  const { user } = useNextAuth();

  // APIからデータを取得する関数
  const fetchProfiles = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // APIパラメータの構築
      const params = new URLSearchParams({
        keyword: filters.keyword,
        categories: filters.categories.join(','),
        minFollowers: filters.followerRange.min.toString(),
        maxFollowers: filters.followerRange.max.toString(),
        sortBy,
        page: currentPage.toString(),
        limit: '12'
      });

      // ログイン済みの場合は実ユーザーIDを付与してお気に入り状態を同期
      if (user?.id) {
        params.set('userId', user.id);
      }

      const response = await fetch(`/api/threads-profiles?${params}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch profiles');
      }

      const data: ApiResponse = await response.json();
      setAccounts(data.profiles);
      setPagination(data.pagination);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setAccounts([]);
      setPagination({
        currentPage: 1,
        totalPages: 1,
        totalCount: 0,
        hasNext: false,
        hasPrev: false
      });
    } finally {
      setLoading(false);
    }
  };

  // 初回読み込みとフィルター変更時にデータを取得
  useEffect(() => {
    fetchProfiles();
  }, [filters, sortBy, currentPage, user?.id]);

  const categories = ['ビジネス', 'テクノロジー', 'デザイン', 'マーケティング', 'ライフスタイル', 'エンターテイメント', 'スポーツ', '教育', '健康', 'その他'];

  const categoryColors: { [key: string]: string } = {
    'ビジネス': 'bg-primary text-white',
    'テクノロジー': 'bg-gray-500 text-white',
    'デザイン': 'bg-purple-500 text-white',
    'マーケティング': 'bg-blue-500 text-white',
    'ライフスタイル': 'bg-green-500 text-white',
    'エンターテイメント': 'bg-pink-500 text-white',
    'スポーツ': 'bg-orange-500 text-white',
    '教育': 'bg-indigo-500 text-white',
    '健康': 'bg-teal-500 text-white',
    'その他': 'bg-gray-400 text-white'
  };

  const handleCategoryChange = (category: string) => {
    setFilters(prev => ({
      ...prev,
      categories: prev.categories.includes(category)
        ? prev.categories.filter(c => c !== category)
        : [...prev.categories, category]
    }));
    setCurrentPage(1); // フィルター変更時はページを1に戻す
  };

  const handleFollowerRangeChange = (type: 'min' | 'max', value: number) => {
    setFilters(prev => ({
      ...prev,
      followerRange: {
        ...prev.followerRange,
        [type]: value
      }
    }));
    setCurrentPage(1); // フィルター変更時はページを1に戻す
  };

  const clearFilters = () => {
    setFilters({
      keyword: '',
      categories: [],
      followerRange: { min: 1000, max: 5000 }
    });
    setCurrentPage(1);
  };

  const handleKeywordChange = (keyword: string) => {
    setFilters(prev => ({ ...prev, keyword }));
    setCurrentPage(1);
  };

  const handleSortChange = (newSortBy: string) => {
    setSortBy(newSortBy);
    setCurrentPage(1);
  };


  const toggleBookmark = async (accountId: string) => {
    const account = accounts.find(acc => acc.id === accountId);
    if (!account) return;

    const isCurrentlyBookmarked = account.isBookmarked;
    const method = isCurrentlyBookmarked ? 'DELETE' : 'POST';
    const userId = user?.id || 'temp-user-id';
    if (!user?.id) {
      console.warn('未ログインのため仮ユーザーIDでブックマークを更新します');
    }

    // 楽観的にUI更新し、ペンディング状態にする
    setAccounts(prev => prev.map(acc => acc.id === accountId ? { ...acc, isBookmarked: !isCurrentlyBookmarked } : acc));
    setPendingBookmarks(prev => {
      const next = new Set(prev);
      next.add(accountId);
      return next;
    });

    try {
      const response = await fetch('/api/favorites', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, profileId: accountId })
      });

      if (!response.ok) {
        throw new Error('Failed to update bookmark');
      }

      // 他のタブ/コンポーネントへ同期イベントを通知（最終状態は楽観的更新と一致）
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('favorites:changed', { detail: { profileId: accountId, bookmarked: !isCurrentlyBookmarked } }));
      }
    } catch (error) {
      console.error('Error toggling bookmark:', error);
      setError('ブックマークの更新に失敗しました');
      // 失敗時はロールバック
      setAccounts(prev => prev.map(acc => acc.id === accountId ? { ...acc, isBookmarked: isCurrentlyBookmarked } : acc));
    } finally {
      setPendingBookmarks(prev => {
        const next = new Set(prev);
        next.delete(accountId);
        return next;
      });
    }
  };

  // 他コンポーネントからのお気に入り変更イベントを購読し、検索カード表示を同期
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { profileId: string; bookmarked: boolean };
      if (!detail || !detail.profileId) return;
      setAccounts(prev => prev.map(acc => acc.id === detail.profileId ? { ...acc, isBookmarked: detail.bookmarked } : acc));
    };
    window.addEventListener('favorites:changed', handler as EventListener);
    return () => {
      window.removeEventListener('favorites:changed', handler as EventListener);
    };
  }, []);

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  const followerTag = `${filters.followerRange.min.toLocaleString()}〜${filters.followerRange.max.toLocaleString()}フォロワー`;
  const activeFilters = [
    ...filters.categories,
    ...(filters.followerRange.min !== 1000 || filters.followerRange.max !== 5000 
      ? [followerTag] 
      : [])
  ];

  return (
    <div className="h-full bg-gray-50">
      {/* ヘッダー */}
      <Header
        title="検索"
        subtitle="詳細な条件でアカウントを検索"
        showLogo={false}
        actions={[
          {
            label: '絞り込み',
            onClick: () => setShowFilters(!showFilters),
            variant: 'primary',
            icon: <FunnelIcon className="w-4 h-4" />
          },
          {
            label: 'CSV出力',
            onClick: () => console.log('CSV出力'),
            variant: 'outline',
            icon: <DownloadIcon className="w-4 h-4" />
          }
        ]}
      />

      <div className="flex flex-col lg:flex-row h-full relative">
        {/* モバイル用オーバーレイ */}
        {showFilters && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
            onClick={() => setShowFilters(false)}
          />
        )}

        {/* フィルターサイドバー */}
        <div className={`
          lg:w-80 bg-white border-r border-gray-200 lg:h-full overflow-y-auto
          ${showFilters ? 'fixed inset-y-0 left-0 w-80 z-50 shadow-xl lg:relative lg:shadow-none' : 'hidden lg:block'}
          lg:z-auto
        `}>
          <div className="p-4">
            <div className="flex items-center justify-between mb-6 lg:hidden">
              <h2 className="text-lg font-semibold text-gray-900">フィルター</h2>
              <Button
                 variant="ghost"
                 size="sm"
                 onClick={() => setShowFilters(false)}
                 className="hover:bg-gray-100"
               >
                 <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                 </svg>
               </Button>
            </div>

            {/* キーワード検索 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                キーワード検索
              </label>
              <div className="relative">
                 <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                 <input
                  type="text"
                  placeholder="キーワードで検索…"
                  value={filters.keyword}
                  onChange={(e) => handleKeywordChange(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 sm:py-2 text-base sm:text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  disabled={loading}
                />
              </div>
            </div>

            {/* カテゴリ選択 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                カテゴリ
              </label>
              <div className="space-y-2">
                {categories.map(category => (
                  <label key={category} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={filters.categories.includes(category)}
                      onChange={() => handleCategoryChange(category)}
                      className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                    />
                    <span className="ml-2 text-sm text-gray-700">{category}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* フォロワー数範囲 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                フォロワー数
              </label>
              <div className="space-y-3">
                {/* 小さい画面で折り返し、大きい画面では横並び維持 */}
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <input
                    type="number"
                    placeholder="最小値"
                    value={filters.followerRange.min}
                    onChange={(e) => handleFollowerRangeChange('min', parseInt(e.target.value) || 0)}
                    className="w-full sm:flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                  <span className="text-gray-500 flex-shrink-0">〜</span>
                  <input
                    type="number"
                    placeholder="最大値"
                    value={filters.followerRange.max}
                    onChange={(e) => handleFollowerRangeChange('max', parseInt(e.target.value) || 0)}
                    className="w-full sm:flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                </div>
                <div className="flex space-x-2">
                  <Button variant="primary" size="sm" className="flex-1">
                    適用する
                  </Button>
                  <Button variant="outline" size="sm" onClick={clearFilters} className="flex-1">
                    リセット
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* メインコンテンツ */}
        <div className="flex-1 p-4 overflow-y-auto">
          {/* 検索結果ヘッダー */}
          <div className="mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
              <p className="text-gray-600 mb-2 sm:mb-0">
                {loading ? '検索中...' : `${pagination.totalCount}件のアカウントが見つかりました`}
              </p>
              <select
                value={sortBy}
                onChange={(e) => handleSortChange(e.target.value)}
                className="px-3 py-3 sm:py-2 text-base sm:text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent min-w-0 w-full sm:w-auto"
                disabled={loading}
              >
                <option value="followers">フォロワー数順</option>
                <option value="engagement">エンゲージメント率順</option>
                <option value="recent">最新投稿順</option>
                <option value="name">名前順</option>
              </select>
            </div>

            {/* アクティブフィルタータグ */}
            {activeFilters.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {activeFilters.map((filter, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-primary-100 text-primary-700 border border-primary-200"
                  >
                    {filter}
                    <button
                       onClick={() => {
                         if (categories.includes(filter)) {
                           handleCategoryChange(filter);
                         } else if (filter === followerTag) {
                           setFilters(prev => ({
                             ...prev,
                             followerRange: { min: 1000, max: 5000 }
                           }));
                           setCurrentPage(1);
                         }
                       }}
                       className="ml-2 hover:text-primary-600"
                     >
                       <TrashIcon className="w-3 h-3" />
                     </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* エラー表示 */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600">{error}</p>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={fetchProfiles}
                className="mt-2"
              >
                再試行
              </Button>
            </div>
          )}

          {/* ローディング表示 */}
          {loading && (
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              <span className="ml-2 text-gray-600">検索中...</span>
            </div>
          )}

          {/* アカウントカード（ホームと同一デザイン） */}
          {!loading && !error && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-6 mb-8">
              {accounts.map((account) => (
                <div key={account.id} className="h-full">
                  <div className="bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-md p-5 flex flex-col justify-between transition h-full">
                    {/* 上部：プロフィール */}
                    <div>
                      <div className="flex items-start space-x-3 mb-3">
                        <AvatarOrInitial label={account.name} avatar={account.avatar} />
                        <div className="flex flex-col">
                          <span className="text-base font-semibold text-gray-900">{account.name}</span>
                          <span className="text-sm text-gray-500 mb-2">@{account.username}</span>
                        </div>
                      </div>

                      {/* 中央：プロフィール見出し */}
                      <div className="mb-1">
                        <span className="text-xs font-medium text-gray-400 tracking-wide">プロフィール</span>
                      </div>
                      {/* 中央：説明テキスト */}
                      <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed mb-3">
                        {account.bio}
                      </p>
                    </div>

                    {/* 下部：フォロワー数（上） + フォロー/お気に入り（同じ高さ） */}
                    <div>
                      <div className="mb-2">
                        <span className="text-sm text-gray-500">{account.followers.toLocaleString()} フォロワー</span>
                        <div className="mt-1">
                          <span
                            className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${categoryColors[account.category] || 'bg-gray-400 text-white'}`}
                          >
                            {account.category}
                          </span>
                        </div>
                        <span className="block w-full border-b border-gray-300 mt-1" />
                      </div>
                      <div className="flex items-center justify-between">
                        <Button
                          variant="ghost"
                          onClick={() => {
                            const username = account.username?.replace(/^@/, '');
                            const profileUrl = account.url || `https://www.threads.net/@${username}`;
                            if (profileUrl) {
                              window.open(profileUrl, '_blank');
                            }
                          }}
                          className="w-full h-10 bg-black text-white text-sm font-medium rounded-md hover:bg-gray-800 transition"
                        >
                          フォロー
                        </Button>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(account.id)}
                          aria-label="bookmark"
                          aria-pressed={account.isBookmarked}
                          aria-busy={pendingBookmarks.has(account.id)}
                          disabled={pendingBookmarks.has(account.id)}
                          className={
                            `ml-3 h-10 w-10 flex items-center justify-center rounded-md border transition ` +
                            (account.isBookmarked
                              ? 'bg-orange-500 border-orange-500 text-white'
                              : `border-gray-300 text-gray-400 ${pendingBookmarks.has(account.id) ? 'opacity-60 cursor-not-allowed' : 'hover:text-orange-500 hover:border-orange-500'}`)
                          }
                        >
                          <Bookmark className={`w-5 h-5 ${account.isBookmarked ? 'text-white' : ''}`} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* データが見つからない場合 */}
          {!loading && !error && accounts.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-500 text-lg">検索条件に一致するアカウントが見つかりませんでした。</p>
              <p className="text-gray-400 mt-2">検索条件を変更してお試しください。</p>
            </div>
          )}

          {/* ページネーション */}
          {!loading && !error && accounts.length > 0 && pagination.totalPages > 1 && (
            <div className="flex justify-center">
              <nav className="flex items-center space-x-1 sm:space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  disabled={!pagination.hasPrev || loading} 
                  onClick={() => setCurrentPage(currentPage - 1)}
                  className="h-10 w-10 sm:h-8 sm:w-8"
                >
                  &lt;
                </Button>
                
                {/* ページ番号の表示 */}
                {(() => {
                  const totalPages = pagination.totalPages;
                  const current = currentPage;
                  const pages = [];
                  
                  // 表示するページ番号の範囲を計算
                  let startPage = Math.max(1, current - 2);
                  let endPage = Math.min(totalPages, current + 2);
                  
                  // 5ページ未満の場合は調整
                  if (endPage - startPage < 4) {
                    if (startPage === 1) {
                      endPage = Math.min(totalPages, startPage + 4);
                    } else if (endPage === totalPages) {
                      startPage = Math.max(1, endPage - 4);
                    }
                  }
                  
                  // 最初のページを表示
                  if (startPage > 1) {
                    pages.push(
                      <Button
                        key={1}
                        variant={current === 1 ? "primary" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(1)}
                        disabled={loading}
                        className="h-10 w-10 sm:h-8 sm:w-8 text-base sm:text-sm"
                      >
                        1
                      </Button>
                    );
                    
                    if (startPage > 2) {
                      pages.push(
                        <span key="ellipsis1" className="px-2 text-gray-500">...</span>
                      );
                    }
                  }
                  
                  // 中間のページを表示
                  for (let i = startPage; i <= endPage; i++) {
                    pages.push(
                      <Button
                        key={i}
                        variant={current === i ? "primary" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(i)}
                        disabled={loading}
                        className="h-10 w-10 sm:h-8 sm:w-8 text-base sm:text-sm"
                      >
                        {i}
                      </Button>
                    );
                  }
                  
                  // 最後のページを表示
                  if (endPage < totalPages) {
                    if (endPage < totalPages - 1) {
                      pages.push(
                        <span key="ellipsis2" className="px-2 text-gray-500">...</span>
                      );
                    }
                    
                    pages.push(
                      <Button
                        key={totalPages}
                        variant={current === totalPages ? "primary" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(totalPages)}
                        disabled={loading}
                        className="h-10 w-10 sm:h-8 sm:w-8 text-base sm:text-sm"
                      >
                        {totalPages}
                      </Button>
                    );
                  }
                  
                  return pages;
                })()}
                
                <Button 
                  variant="outline" 
                  size="sm" 
                  disabled={!pagination.hasNext || loading}
                  onClick={() => setCurrentPage(currentPage + 1)}
                  className="h-10 w-10 sm:h-8 sm:w-8"
                >
                  &gt;
                </Button>
              </nav>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SearchPage;
// ホームカードと同一デザイン用のアバター表示（画像がなければアイコン）
const AvatarOrInitial: React.FC<{ label: string; avatar?: string }> = ({ label, avatar }) => {
  const [loadError, setLoadError] = React.useState(false);
  const showImage = !!avatar && !loadError;
  if (showImage) {
    return (
      <img
        src={`/api/avatar-proxy?url=${encodeURIComponent(avatar!)}`}
        alt={label}
        className="rounded-full w-8 h-8 object-cover"
        onError={() => setLoadError(true)}
      />
    );
  }
  return (
    <div className="bg-gray-200 text-gray-600 rounded-full w-8 h-8 flex items-center justify-center">
      <User className="w-5 h-5" />
    </div>
  );
};