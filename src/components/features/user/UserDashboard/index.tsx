import React, { useState, useEffect } from 'react';
import UserSidebar from '../UserSidebar';
import ProfileCard from '../ProfileCard';
import AccountList from '../AccountList';
import MyListTab from '../MyListTab';
import SearchPage from '../SearchPage';
import Header from '../../../common/Header';
// 設定タブ用のコンポーネントをトップでインポート
import Sidebar from '../../../settings/Sidebar';
import ProfileForm from '../../../settings/ProfileForm';
import CategoryForm from '../../../settings/CategoryForm';
import SubscriptionForm from '../../../settings/SubscriptionForm';
import AccountForm from '../../../settings/AccountForm';
import {
  HomeIcon,
  SearchIcon,
  BookmarkIcon,
  ChartBarIcon,
  CogIcon,
  UserIcon,
  BellIcon
} from '../../../ui/Icons/index';
import { MenuItem } from '../../../../types';
import { useNextAuth } from '../../../../hooks/useNextAuth';
import { storage } from '../../../../utils/helpers';

interface FavoriteProfile {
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
  favoritedAt: string;
}

interface FavoritesResponse {
  profiles: FavoriteProfile[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

interface AccountItem {
  id: string | number;
  name: string;
  username: string; // includes leading '@'
  bio: string;
  followers: string; // formatted number string
  avatar?: string;
  category?: string;
  isBookmarked?: boolean;
}

type SettingsTabKey = 'profile' | 'category' | 'subscription' | 'account';

interface UserDashboardProps {
  initialAccounts?: AccountItem[];
  initialError?: string | null;
  initialTab?: 'home' | 'search' | 'mylist' | 'settings';
  initialSettingsTab?: SettingsTabKey;
}

const UserDashboard: React.FC<UserDashboardProps> = ({ initialAccounts = [], initialError = null, initialTab = 'home', initialSettingsTab }) => {
  const { user } = useNextAuth();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [bookmarkedProfiles, setBookmarkedProfiles] = useState<Set<string>>(new Set());
  const [favoriteProfiles, setFavoriteProfiles] = useState<FavoriteProfile[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const [favoritesError, setFavoritesError] = useState<string | null>(null);
  const [homeAccounts, setHomeAccounts] = useState<AccountItem[]>(initialAccounts);
  const [homeError, setHomeError] = useState<string | null>(initialError);
  const [homeLoading, setHomeLoading] = useState<boolean>(true);

  // URLとタブの同期（Pages Router）
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useRouter } = require('next/router');
    const router = useRouter();
    React.useEffect(() => {
      if (router?.pathname?.startsWith('/user')) {
        const target = activeTab === 'settings' && initialSettingsTab
          ? `/user/${activeTab}/${initialSettingsTab}`
          : `/user/${activeTab}`;
        if (!router.asPath.includes(target)) {
          router.replace(target, undefined, { shallow: true });
        }
      }
    }, [activeTab, initialSettingsTab]);
  } catch {
    // App Router環境などでは無視
  }

  // ホーム画面：ブックマークの追加/削除（トグル）
  const handleHomeBookmark = async (id: string | number) => {
    try {
      const profileId = String(id);
      const userId = user?.id;
      if (!userId) {
        console.warn('未ログインのためブックマークAPIをスキップします');
        if (typeof window !== 'undefined') {
          alert('ブックマーク機能を利用するにはログインが必要です');
        }
        return;
      }

      // まず追加を試みる（既に追加済みなら409）
      let response = await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, profileId })
      });

      if (response.status === 409) {
        // 既にお気に入り→削除を試す
        response = await fetch('/api/favorites', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, profileId })
        });

        if (!response.ok) {
          throw new Error('Failed to remove favorite');
        }

        // 削除成功：他コンポーネントへ同期イベント
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('favorites:changed', { detail: { profileId, bookmarked: false } }));
        }
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to add favorite');
      }

      // 追加成功：他コンポーネントへ同期イベント
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('favorites:changed', { detail: { profileId, bookmarked: true } }));
      }
    } catch (error) {
      console.error('Error toggling home bookmark:', error);
    }
  };

  const menuItems: MenuItem[] = [
    { id: 'home', name: 'ホーム', icon: <HomeIcon className="w-5 h-5" /> },
    { id: 'search', name: '検索', icon: <SearchIcon className="w-5 h-5" /> },
    { id: 'mylist', name: 'マイリスト', icon: <BookmarkIcon className="w-5 h-5" /> },
    { id: 'settings', name: '設定', icon: <CogIcon className="w-5 h-5" /> }
  ];

  const fetchFavorites = async () => {
    setFavoritesLoading(true);
    setFavoritesError(null);
    
    try {
      const response = await fetch('/api/favorites?userId=temp-user-id&page=1&limit=50'); // TODO: 実際のユーザーIDを取得
      
      if (!response.ok) {
        throw new Error('Failed to fetch favorites');
      }

      const data: FavoritesResponse = await response.json();
      setFavoriteProfiles(data.profiles);
      
    } catch (error) {
      console.error('Error fetching favorites:', error);
      setFavoritesError('マイリストの取得に失敗しました');
    } finally {
      setFavoritesLoading(false);
    }
  };

  const toggleBookmark = async (username: string) => {
    // サンプルデータ用の古いロジック（後で削除予定）
    const newBookmarks = new Set(bookmarkedProfiles);
    if (newBookmarks.has(username)) {
      newBookmarks.delete(username);
    } else {
      newBookmarks.add(username);
    }
    setBookmarkedProfiles(newBookmarks);
  };

  const removeFavorite = async (profileId: string) => {
    try {
      const response = await fetch('/api/favorites', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: 'temp-user-id', // TODO: 実際のユーザーIDを取得
          profileId
        })
      });

      if (!response.ok) {
        throw new Error('Failed to remove favorite');
      }

      // ローカル状態を更新
      setFavoriteProfiles(prev => prev.filter(profile => profile.id !== profileId));
      
    } catch (error) {
      console.error('Error removing favorite:', error);
      setFavoritesError('お気に入りの削除に失敗しました');
    }
  };

  // マイリストタブがアクティブになったときにお気に入りを取得
  useEffect(() => {
    if (activeTab === 'mylist') {
      fetchFavorites();
    }
  }, [activeTab]);

  // ホームタブでレコメンド取得
  useEffect(() => {
    const fetchRecommendations = async () => {
      if (activeTab !== 'home') return;
      setHomeLoading(true);
      setHomeError(null);
      try {
        const rangeToFollowers = (range: string): number | null => {
          switch (range) {
            case '0〜100':
              return 50;
            case '100〜500':
              return 300;
            case '500〜1,000':
              return 750;
            case '1,000〜3,000':
              return 2000;
            case '3,000〜10,000':
              return 6500;
            case '10,000以上':
              return 10000;
            default:
              return null;
          }
        };

        let baselineFollowers: number | null = null;
        try {
          const raw = typeof window !== 'undefined' ? storage.get('user_profile_settings') : null;
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.selectedRange === 'その他') {
              const custom = Number(parsed.customFollowers);
              baselineFollowers = Number.isFinite(custom) && custom > 0 ? custom : null;
            } else if (parsed?.selectedRange) {
              baselineFollowers = rangeToFollowers(parsed.selectedRange);
            }
          }
        } catch {
          // no-op
        }

        const params = (() => {
          const parts: string[] = [];
          if (baselineFollowers && baselineFollowers > 0) {
            parts.push(`followers=${baselineFollowers}`);
          } else {
            parts.push('followers=2000');
          }
          if (user?.id) {
            parts.push(`userId=${encodeURIComponent(user.id)}`);
          }
          return parts.join('&');
        })();
        let response = await fetch(`/api/recommendations?${params}`);
        if (!response.ok) {
          // 設定値やユーザーIDで失敗した場合はフォロワー数フォールバック
          response = await fetch(`/api/recommendations?followers=2000`);
        }
        if (!response.ok) {
          throw new Error('Failed to fetch recommendations');
        }
        const data = await response.json();
        const mapped: AccountItem[] = (data.recommendations || []).map((acc: any) => ({
          id: acc.id,
          name: acc.displayName || acc.username,
          username: acc.username ? `@${acc.username}` : '@unknown',
          bio: acc.bio || '',
          followers: Number(acc.followers_count ?? acc.followers ?? 0).toLocaleString(),
          avatar: acc.avatar,
          category: acc.category || 'その他',
          isBookmarked: !!acc.isBookmarked,
        }));
        setHomeAccounts(mapped);
      } catch (error) {
        console.error('Error fetching recommendations:', error);
        setHomeError('おすすめの取得に失敗しました');
      } finally {
        setHomeLoading(false);
      }
    };
    fetchRecommendations();
  }, [activeTab, user?.id]);

  // 設定変更イベントでホームのレコメンドを即時更新
  useEffect(() => {
    const onSettingsChanged = () => {
      if (activeTab === 'home') {
        // トリガーのみ、既存のuseEffect依存で再取得
        // 依存関係にダミー状態を追加する代わりに直接関数を実行
        (async () => {
          // 既存ロジックを再実行
          const rangeToFollowers = (range: string): number | null => {
            switch (range) {
              case '0〜100':
                return 50;
              case '100〜500':
                return 300;
              case '500〜1,000':
                return 750;
              case '1,000〜3,000':
                return 2000;
              case '3,000〜10,000':
                return 6500;
              case '10,000以上':
                return 10000;
              default:
                return null;
            }
          };
          try {
            setHomeLoading(true);
            setHomeError(null);
            let baselineFollowers: number | null = null;
            const raw = typeof window !== 'undefined' ? storage.get('user_profile_settings') : null;
            if (raw) {
              const parsed = JSON.parse(raw);
              if (parsed?.selectedRange === 'その他') {
                const custom = Number(parsed.customFollowers);
                baselineFollowers = Number.isFinite(custom) && custom > 0 ? custom : null;
              } else if (parsed?.selectedRange) {
                baselineFollowers = rangeToFollowers(parsed.selectedRange);
              }
            }
            const params = (() => {
              const parts: string[] = [];
              if (baselineFollowers && baselineFollowers > 0) {
                parts.push(`followers=${baselineFollowers}`);
              } else {
                parts.push('followers=2000');
              }
              if (user?.id) {
                parts.push(`userId=${encodeURIComponent(user.id)}`);
              }
              return parts.join('&');
            })();
            let response = await fetch(`/api/recommendations?${params}`);
            if (!response.ok) {
              response = await fetch(`/api/recommendations?followers=2000`);
            }
            if (!response.ok) {
              throw new Error('Failed to fetch recommendations');
            }
            const data = await response.json();
            const mapped: AccountItem[] = (data.recommendations || []).map((acc: any) => ({
              id: acc.id,
              name: acc.displayName || acc.username,
              username: acc.username ? `@${acc.username}` : '@unknown',
              bio: acc.bio || '',
              followers: Number(acc.followers_count ?? acc.followers ?? 0).toLocaleString(),
              avatar: acc.avatar,
              category: acc.category || 'その他',
              isBookmarked: !!acc.isBookmarked,
            }));
            setHomeAccounts(mapped);
          } catch (error) {
            console.error('Error fetching recommendations:', error);
            setHomeError('おすすめの取得に失敗しました');
          } finally {
            setHomeLoading(false);
          }
        })();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('profile-settings:changed', onSettingsChanged);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('profile-settings:changed', onSettingsChanged);
      }
    };
  }, [activeTab, user?.id]);

  // ブックマーク変更イベントでホーム一覧の表示を同期
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onFavoritesChanged = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      const profileId = String(detail.profileId);
      const bookmarked = Boolean(detail.bookmarked);
      setHomeAccounts(prev => prev.map(acc =>
        String(acc.id) === profileId ? { ...acc, isBookmarked: bookmarked } : acc
      ));
    };
    window.addEventListener('favorites:changed', onFavoritesChanged as EventListener);
    return () => {
      window.removeEventListener('favorites:changed', onFavoritesChanged as EventListener);
    };
  }, []);

  // サンプルデータ
  const sampleProfiles = [
    { name: '田中太郎', username: 'tanaka_taro', followers: 15420, posts: 234, avatar: 'https://via.placeholder.com/48' },
    { name: '佐藤花子', username: 'sato_hanako', followers: 8930, posts: 156, avatar: 'https://via.placeholder.com/48' },
    { name: '山田次郎', username: 'yamada_jiro', followers: 23100, posts: 445, avatar: 'https://via.placeholder.com/48' },
    { name: '鈴木美咲', username: 'suzuki_misaki', followers: 12750, posts: 298, avatar: 'https://via.placeholder.com/48' }
  ];

  return (
    <div className="flex h-screen bg-gray-50">
      {/* サイドバー */}
      <UserSidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        menuItems={menuItems} 
      />

      {/* メインコンテンツ */}
      {activeTab === 'search' ? (
        <div className="flex-1 overflow-auto">
          <SearchPage />
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          {/* ヘッダー */}
          <Header
            title={menuItems.find(item => item.id === activeTab)?.name || 'ダッシュボード'}
            subtitle="ユーザーダッシュボード"
            showLogo={false}
            actions={[
              {
                label: '追加',
                onClick: () => console.log('追加'),
                variant: 'primary',
                icon: <UserIcon className="w-4 h-4" />
              },
              {
                label: 'エクスポート',
                onClick: () => console.log('エクスポート'),
                variant: 'secondary',
                icon: <BookmarkIcon className="w-4 h-4" />
              },
              {
                label: 'データ更新',
                onClick: () => {
                  if (activeTab === 'mylist') {
                    fetchFavorites();
                  }
                },
                variant: 'outline',
                icon: <SearchIcon className="w-4 h-4" />
              }
            ]}
          />
          
          <div className="p-8">
          {activeTab === 'home' && (
            <div>
              {/* サマリーカード削除 */}

              {/* アカウントリスト（指定デザイン） */}
          {homeError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600">{homeError}</p>
            </div>
          )}
              {homeLoading ? (
                <div className="text-gray-600">おすすめを取得中...</div>
              ) : (
                <AccountList accounts={homeAccounts} onBookmark={handleHomeBookmark} />
              )}
            </div>
          )}

          {activeTab === 'mylist' && (
            <MyListTab className="bg-transparent" />
          )}

          {activeTab === 'settings' && (
            <SettingsSection initialSettingsTab={initialSettingsTab} />
          )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDashboard;

// 設定セクション（ユーザー側タブ内）

const SettingsSection: React.FC<{ initialSettingsTab?: SettingsTabKey }> = ({ initialSettingsTab }) => {
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTabKey>(initialSettingsTab || 'profile');

  // 設定タブのURL同期（/user/settings/[section]）
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useRouter } = require('next/router');
    const router = useRouter();
    React.useEffect(() => {
      if (router?.pathname?.startsWith('/user')) {
        router.replace(`/user/settings/${activeSettingsTab}`, undefined, { shallow: true });
      }
    }, [activeSettingsTab]);
  } catch {
    // noop
  }

  return (
    <div className="bg-gray-50 rounded-lg p-4">
      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6">
        <Sidebar activeTab={activeSettingsTab} onChange={setActiveSettingsTab} />
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          {activeSettingsTab === 'profile' && <ProfileForm />}
          {activeSettingsTab === 'category' && <CategoryForm />}
          {activeSettingsTab === 'subscription' && <SubscriptionForm />}
          {activeSettingsTab === 'account' && <AccountForm />}
        </div>
      </div>
    </div>
  );
};