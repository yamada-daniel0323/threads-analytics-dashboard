import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import { 
  ExternalLink, 
  Star, 
  Calendar, 
  MapPin, 
  Briefcase, 
  Users, 
  TrendingUp,
  Heart,
  MessageCircle,
  Repeat2,
  RefreshCw
} from 'lucide-react';
import { Account } from '../../../../types';
import PostContent from '../../../common/PostContent';

// AvatarImageコンポーネントの定義
interface AvatarImageProps {
  src?: string;
  alt: string;
  fallbackText: string;
  username?: string;
  featured?: boolean;
}

const AvatarImage: React.FC<AvatarImageProps> = ({ src, alt, fallbackText, username, featured }) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [isLoading, setIsLoading] = useState(!!src);

  useEffect(() => {
    if (src) {
      setImageLoaded(false);
      setImageError(false);
      setIsLoading(true);
      
      // プロキシAPIを使用してCORS制限を回避
      const proxyUrl = `/api/avatar-proxy?url=${encodeURIComponent(src)}`;
      
      // 画像の事前読み込みとタイムアウト処理
      const img = new Image();
      const timeoutId = setTimeout(() => {
        console.warn(`Avatar image timeout for ${username}:`, src);
        setImageError(true);
        setIsLoading(false);
      }, 10000); // 10秒でタイムアウト（プロキシ経由なので少し長めに）

      img.onload = () => {
        clearTimeout(timeoutId);
        console.log(`Avatar image loaded successfully for ${username}:`, src);
        setImageLoaded(true);
        setImageError(false);
        setIsLoading(false);
      };

      img.onerror = () => {
        clearTimeout(timeoutId);
        console.error(`Avatar image failed to load for ${username}:`, src);
        setImageError(true);
        setIsLoading(false);
      };

      img.src = proxyUrl;

      return () => {
        clearTimeout(timeoutId);
      };
    }
  }, [src, username]);

  if (!src || imageError) {
    return (
      <div className="relative w-16 h-16">
        <div className="w-16 h-16 bg-orange-500 rounded-full flex items-center justify-center text-white font-semibold text-lg">
          {fallbackText}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-16 h-16">
      {isLoading && (
        <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center animate-pulse">
          <div className="w-10 h-10 bg-gray-300 rounded-full"></div>
        </div>
      )}
      {imageLoaded && (
        <img 
          src={`/api/avatar-proxy?url=${encodeURIComponent(src || '')}`} 
          alt={alt} 
          className="w-16 h-16 rounded-full object-cover"
        />
      )}
      {!imageLoaded && !isLoading && (
        <div className="w-16 h-16 bg-orange-500 rounded-full flex items-center justify-center text-white font-semibold text-lg">
          {fallbackText}
        </div>
      )}
    </div>
  );
};

interface AccountDetailPageProps {
  account: Account;
  onBack: () => void;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onRefresh: (id: string) => void;
  onToggleFeatured?: (id: string) => void;
}

interface AccountDetailData {
  id: string;
  username: string;
  displayName?: string;
  url: string;
  avatar?: string;
  bio?: string;
  followers: string;
  following: string;
  category?: string;
  status: string;
  priority: string;
  engagementRate: number;
  avgLikes: number;
  recentPosts: number;
  createdAt: string;
  updatedAt: string;
  lastPostDate?: string;
  // 追加の属性（ダミーデータ）
  foundingYear?: string;
  location?: string;
  industry?: string;
  industrySource?: 'bio' | 'category' | null;
  teamSize?: string;
  tags?: string[];
  dataSource?: string;
  firstDataCollection?: string;
  lastUpdate?: string;
}

interface PostSample {
  id: string;
  content: string;
  author: string;
  publishedAt: string;
  likes: number;
  replies: number;
  reposts: number;
  comments: number;
  createdAt: string;
  date: string;
  quote?: string;
  reply?: string;
  repost?: string;
  repostAuthor?: string;
}

const AccountDetailPage: React.FC<AccountDetailPageProps> = ({
  account,
  onBack,
  onEdit,
  onRefresh,
  onDelete,
  onToggleFeatured
}) => {
  const router = useRouter();

  const getPriorityText = (priority: string | boolean) => {
    // boolean型の場合の処理（後方互換性のため）
    if (typeof priority === 'boolean') {
      return priority 
        ? { text: '高', color: 'bg-red-100 text-red-700' }
        : { text: '中', color: 'bg-orange-100 text-orange-700' };
    }

    // 文字列型の場合の処理
    switch (priority) {
      case 'high':
        return { text: '高', color: 'bg-red-100 text-red-700' };
      case 'medium':
        return { text: '中', color: 'bg-orange-100 text-orange-700' };
      case 'normal':
        return { text: '中', color: 'bg-orange-100 text-orange-700' };
      case 'low':
        return { text: '低', color: 'bg-gray-100 text-gray-700' };
      default:
        return { text: '中', color: 'bg-orange-100 text-orange-700' };
    }
  };

  const [accountData, setAccountData] = useState<AccountDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [posts, setPosts] = useState<PostSample[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [showAllPosts, setShowAllPosts] = useState(false);
  const [editingTags, setEditingTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [isEditingStatus, setIsEditingStatus] = useState(false);
  const [isEditingPriority, setIsEditingPriority] = useState(false);
  const [isEditingTags, setIsEditingTags] = useState(false);
  const [editingStatus, setEditingStatus] = useState('');
  const [editingPriorityLevel, setEditingPriorityLevel] = useState('');
  
  // 編集モード管理
  const [isEditMode, setIsEditMode] = useState(false);
  
  // 保存状態の管理
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const fetchPosts = async (accountId: string) => {
    try {
      setPostsLoading(true);
      const response = await fetch(`/api/admin/accounts/${accountId}/posts`);
      if (!response.ok) {
        throw new Error('投稿データの取得に失敗しました');
      }
      const result = await response.json();
      if (result.success) {
        const posts = result.data.posts;
        // 投稿データが空の場合はサンプルデータを表示
        if (posts.length === 0) {
          setPosts(getSamplePosts());
        } else {
          setPosts(posts);
        }
      }
    } catch (err) {
      console.error('投稿データの取得エラー:', err);
      // エラーの場合もサンプルデータを表示
      setPosts(getSamplePosts());
    } finally {
      setPostsLoading(false);
    }
  };

  const getSamplePosts = (): PostSample[] => {
    return [
      {
        id: 'sample-1',
        content: '今日は素晴らしい一日でした！新しいプロジェクトが始まって、チーム全体のモチベーションが高まっています。 #新プロジェクト #チームワーク',
        author: 'sample_user',
        publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        likes: 45,
        replies: 8,
        reposts: 12,
        comments: 8,
        createdAt: new Date().toISOString(),
        date: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        repost: 'テクノロジーの進歩により、私たちの働き方が大きく変わってきています。リモートワークが当たり前になり、新しいコラボレーションツールが次々と登場しています。',
        repostAuthor: 'tech_expert'
      },
      {
        id: 'sample-2',
        content: 'AIと機械学習について学んでいます。この分野の発展は本当に驚くべきものがありますね。',
        author: 'sample_user',
        publishedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
        likes: 23,
        replies: 5,
        reposts: 7,
        comments: 5,
        createdAt: new Date().toISOString(),
        date: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
        quote: '人工知能の未来について考えると、私たちの生活がどのように変わっていくのか、とても興味深いです。教育、医療、エンターテインメントなど、あらゆる分野で革新が起こっています。'
      },
      {
        id: 'sample-3',
        content: '週末のハイキングで美しい景色を見ることができました。自然の中で過ごす時間は本当に貴重ですね。',
        author: 'sample_user',
        publishedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        likes: 67,
        replies: 12,
        reposts: 15,
        comments: 12,
        createdAt: new Date().toISOString(),
        date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        reply: '@nature_lover さんのおすすめスポットに行ってきました！本当に素晴らしい場所でした。写真では伝わらない美しさがありますね。次回はもっと時間をかけて探索したいと思います。'
      }
    ];
  };

  useEffect(() => {
    fetchAccountDetail();
  }, [account.id]);

  const fetchAccountDetail = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/admin/accounts/${account.id}`);
      if (!response.ok) {
        throw new Error('アカウントデータの取得に失敗しました');
      }
      
      const data = await response.json();
      
      // APIから取得したデータをそのまま使用
      setAccountData(data);
      // アカウントデータ取得後に投稿データも取得
      await fetchPosts(account.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return '不明';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return '不明';
      
      return date.toLocaleDateString('ja-JP', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return '不明';
    }
  };



  const handleSaveTags = async () => {
    if (!accountData?.id) return;

    try {
      const response = await fetch(`/api/admin/accounts/${accountData.id}/tags`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ tags: editingTags }),
      });

      if (!response.ok) {
        throw new Error('タグの更新に失敗しました');
      }

      // 成功時の処理
      setAccountData({ ...accountData, tags: editingTags });
      alert('タグが正常に更新されました');
    } catch (error) {
      console.error('タグ更新エラー:', error);
      alert('タグの更新に失敗しました');
    }
  };

  const handleSaveStatus = async () => {
    if (!accountData) return;

    try {
      const response = await fetch(`/api/admin/accounts/${accountData.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: editingStatus }),
      });

      if (!response.ok) {
        throw new Error('Failed to save status');
      }

      const updatedAccount = await response.json();
      setAccountData(prev => prev ? { ...prev, status: editingStatus } : null);
      setIsEditingStatus(false);
      alert('公開状態が正常に保存されました');
    } catch (error) {
      console.error('Error saving status:', error);
      alert('公開状態の保存に失敗しました');
    }
  };

  const handleSavePriority = async () => {
    if (!accountData) return;

    try {
      const response = await fetch(`/api/admin/accounts/${accountData.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ priority: editingPriorityLevel }),
      });

      if (!response.ok) {
        throw new Error('Failed to save priority');
      }

      const updatedAccount = await response.json();
      setAccountData(prev => prev ? { ...prev, priority: editingPriorityLevel } : null);
      setIsEditingPriority(false);
      alert('優先度レベルが正常に保存されました');
    } catch (error) {
      console.error('Error saving priority:', error);
      alert('優先度レベルの保存に失敗しました');
    }
  };

  const startEditingStatus = () => {
    setEditingStatus(accountData?.status || 'PUBLISHED');
    setIsEditingStatus(true);
  };

  const startEditingPriority = () => {
    setEditingPriorityLevel(typeof accountData?.priority === 'string' ? accountData.priority : (accountData?.priority ? 'high' : 'normal'));
    setIsEditingPriority(true);
  };

  const cancelEditingStatus = () => {
    setIsEditingStatus(false);
    setEditingStatus('');
  };

  const cancelEditingPriority = () => {
    setIsEditingPriority(false);
    setEditingPriorityLevel('');
  };

  // 統合保存関数
  const handleSaveAll = useCallback(async () => {
    console.log('handleSaveAll関数が呼び出されました');
    if (!accountData?.id) {
      console.log('accountData.idが存在しません:', accountData);
      return;
    }

    const hasChanges = 
      (isEditingStatus && editingStatus !== accountData.status) ||
      (isEditingPriority && editingPriorityLevel !== accountData.priority) ||
      (isEditingTags && JSON.stringify(editingTags) !== JSON.stringify(accountData.tags));

    console.log('変更チェック:', {
      isEditingStatus,
      editingStatus,
      accountStatus: accountData.status,
      isEditingPriority,
      editingPriorityLevel,
      accountPriority: accountData.priority,
      isEditingTags,
      editingTags,
      accountTags: accountData.tags,
      hasChanges
    });

    if (!hasChanges) {
      console.log('変更がありません');
      setSaveMessage('変更がありません');
      setTimeout(() => setSaveMessage(null), 3000);
      return;
    }

    try {
      setIsSaving(true);
      setSaveMessage(null);
      
      const promises = [];
      let updatedData = { ...accountData };

      // 公開状態の保存
      if (isEditingStatus && editingStatus !== accountData.status) {
        promises.push(
          fetch(`/api/admin/accounts/${accountData.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: editingStatus }),
          }).then(response => {
            if (response.ok) {
              updatedData.status = editingStatus;
            }
            return response;
          })
        );
      }

      // 優先度の保存
      if (isEditingPriority && editingPriorityLevel !== accountData.priority) {
        promises.push(
          fetch(`/api/admin/accounts/${accountData.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ priority: editingPriorityLevel }),
          }).then(response => {
            if (response.ok) {
              updatedData.priority = editingPriorityLevel;
            }
            return response;
          })
        );
      }

      // タグの保存
      if (isEditingTags && JSON.stringify(editingTags) !== JSON.stringify(accountData.tags)) {
        promises.push(
          fetch(`/api/admin/accounts/${accountData.id}/tags`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tags: editingTags }),
          }).then(response => {
            if (response.ok) {
              updatedData.tags = editingTags;
            }
            return response;
          })
        );
      }

      const responses = await Promise.all(promises);
      const allSuccessful = responses.every(response => response.ok);

      if (allSuccessful) {
        // 成功時の状態更新
        setAccountData(updatedData);

        // 編集状態をリセット
        setIsEditingStatus(false);
        setIsEditingPriority(false);
        setIsEditingTags(false);

        // アカウント管理画面に変更を通知
        const syncEvent = new CustomEvent('account-status-updated', {
          detail: {
            accountId: accountData.id,
            status: updatedData.status,
            priority: updatedData.priority,
            tags: updatedData.tags
          }
        });
        window.dispatchEvent(syncEvent);

        setSaveMessage('すべての変更が正常に保存されました');
        setTimeout(() => setSaveMessage(null), 3000);
      } else {
        throw new Error('一部の保存に失敗しました');
      }
    } catch (error) {
      console.error('統合保存エラー:', error);
      setSaveMessage('保存に失敗しました');
      setTimeout(() => setSaveMessage(null), 5000);
    } finally {
      setIsSaving(false);
    }
  }, [accountData, isEditingStatus, editingStatus, isEditingPriority, editingPriorityLevel, isEditingTags, editingTags]);

  // 編集モードが変更されたときにタグを初期化
  useEffect(() => {
    if (isEditingTags && accountData?.tags) {
      setEditingTags([...accountData.tags]);
    }
  }, [isEditingTags, accountData?.tags]);

  // ヘッダーの保存ボタンからのイベントリスナー
  useEffect(() => {
    const handleSaveEvent = () => {
      console.log('保存イベントを受信しました');
      handleSaveAll();
    };

    window.addEventListener('save-account-details', handleSaveEvent);
    return () => {
      window.removeEventListener('save-account-details', handleSaveEvent);
    };
  }, [handleSaveAll]);

  // 編集状態の変更を親コンポーネントに通知
  useEffect(() => {
    const hasChanges = 
      (isEditingStatus && editingStatus !== accountData?.status) ||
      (isEditingPriority && editingPriorityLevel !== accountData?.priority) ||
      (isEditingTags && JSON.stringify(editingTags) !== JSON.stringify(accountData?.tags));

    const event = new CustomEvent('account-editing-state-changed', {
      detail: { hasChanges }
    });
    window.dispatchEvent(event);
  }, [isEditingStatus, editingStatus, accountData?.status, isEditingPriority, editingPriorityLevel, accountData?.priority, isEditingTags, editingTags, accountData?.tags]);

  // 保存状態の変更を親コンポーネントに通知
  useEffect(() => {
    const event = new CustomEvent('account-saving-state-changed', {
      detail: { isSaving }
    });
    window.dispatchEvent(event);
  }, [isSaving]);

  // 編集モードの切り替え
  const handleToggleEditMode = () => {
    if (!isEditMode && accountData) {
      // 編集開始時に現在の値を設定
      setEditingStatus(accountData.status);
      setEditingPriorityLevel(typeof accountData.priority === 'string' ? accountData.priority : (accountData.priority ? 'high' : 'normal'));
      setEditingTags([...(accountData.tags || [])]);
      setIsEditingStatus(true);
      setIsEditingPriority(true);
      setIsEditingTags(true);
    } else {
      // 編集キャンセル時に状態をリセット
      setIsEditingStatus(false);
      setIsEditingPriority(false);
      setIsEditingTags(false);
      setEditingStatus('');
      setEditingPriorityLevel('');
      setEditingTags([]);
      setNewTag('');
    }
    setIsEditMode(!isEditMode);
  };

  // 編集保存
  const handleSaveEdit = async () => {
    await handleSaveAll();
    setIsEditMode(false);
  };

  // タグ追加
  const handleAddTag = () => {
    if (newTag.trim() && !editingTags.includes(newTag.trim())) {
      setEditingTags([...editingTags, newTag.trim()]);
      setNewTag('');
    }
  };

  // タグ削除
  const handleRemoveTag = (tagToRemove: string) => {
    setEditingTags(editingTags.filter(tag => tag !== tagToRemove));
  };

  // AdminDashboardからの編集モード切り替えイベントを受信
  useEffect(() => {
    const handleEditModeToggle = (event: CustomEvent) => {
      if (event.detail.accountId === accountData?.id) {
        handleToggleEditMode();
      }
    };

    window.addEventListener('toggle-account-edit-mode', handleEditModeToggle as EventListener);
    return () => {
      window.removeEventListener('toggle-account-edit-mode', handleEditModeToggle as EventListener);
    };
  }, [accountData?.id]);

  // アカウント管理画面からのステータス更新イベントを受信
  useEffect(() => {
    const handleAccountManagementStatusUpdate = (event: CustomEvent) => {
      const { accountId, status, priority, tags } = event.detail;
      
      if (accountId === accountData?.id) {
        // アカウントデータを更新
        setAccountData(prevData => {
          if (!prevData) return prevData;
          
          return {
            ...prevData,
            status: status === 'PUBLISHED' ? 'published' : 'hidden',
            priority: priority,
            tags: tags || []
          };
        });
        
        // 編集中の値も更新
        setEditingStatus(status === 'PUBLISHED' ? 'published' : 'hidden');
        setEditingPriorityLevel(priority);
        setEditingTags(tags || []);
      }
    };

    window.addEventListener('account-management-status-updated', handleAccountManagementStatusUpdate as EventListener);
    
    return () => {
      window.removeEventListener('account-management-status-updated', handleAccountManagementStatusUpdate as EventListener);
    };
  }, [accountData?.id, handleToggleEditMode]);

  // データ更新ボタンのハンドラー
  const handleRefreshData = async (accountId: string) => {
    try {
      const response = await fetch(`/api/admin/accounts/${accountId}/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('データ更新に失敗しました');
      }

      const result = await response.json();
      alert('データが正常に更新されました');
      
      // データを再取得
      await fetchAccountDetail();
    } catch (error) {
      console.error('データ更新エラー:', error);
      alert('データ更新に失敗しました');
    }
  };

  // Threadsで開くボタンのハンドラー
  const handleOpenInThreads = async (accountId: string) => {
    try {
      const response = await fetch(`/api/admin/accounts/${accountId}/threads-url`);
      
      if (!response.ok) {
        throw new Error('Threads URLの取得に失敗しました');
      }

      const result = await response.json();
      
      if (result.threadsUrl) {
        window.open(result.threadsUrl, '_blank');
      } else {
        alert('Threads URLが見つかりませんでした');
      }
    } catch (error) {
      console.error('Threads URL取得エラー:', error);
      alert('Threads URLの取得に失敗しました');
    }
  };

  const formatPostDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 24) {
      return `${diffInHours}時間前`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays}日前`;
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">読み込み中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600">{error}</p>
          <button
            onClick={onBack}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            一覧に戻る
          </button>
        </div>
      </div>
    );
  }

  if (!accountData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">アカウントデータが見つかりません</p>
          <button
            onClick={onBack}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            一覧に戻る
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 保存状態のフィードバック */}
      {(isSaving || saveMessage) && (
        <div className="fixed top-4 right-4 z-50">
          {isSaving && (
            <div className="bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              <span>保存中...</span>
            </div>
          )}
          {saveMessage && !isSaving && (
            <div className={`px-4 py-2 rounded-lg shadow-lg ${
              saveMessage.includes('成功') || saveMessage.includes('正常')
                ? 'bg-green-500 text-white'
                : saveMessage.includes('失敗') || saveMessage.includes('エラー')
                ? 'bg-red-500 text-white'
                : 'bg-yellow-500 text-white'
            }`}>
              {saveMessage}
            </div>
          )}
        </div>
      )}

      {/* メインコンテンツ */}
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        
        {/* 1. 上段フル幅カード: アカウント情報 */}
        <div className="rounded-lg border bg-white shadow-sm p-6">
          <div className="flex justify-between">
            {/* 左側: アイコン・名前・ユーザー名・Bio・属性 */}
            <div className="flex items-start space-x-6">
              {/* アイコン */}
              <AvatarImage
                src={accountData.avatar}
                alt={accountData.displayName || accountData.username}
                fallbackText={getInitials(accountData.displayName || accountData.username)}
                username={accountData.username}
              />
              
              {/* プロフィール情報 */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-xl font-bold text-gray-900 flex items-center">
                    {accountData.displayName || accountData.username}
                    {onToggleFeatured && (
                      <button
                        onClick={() => onToggleFeatured(account.id)}
                        className={`ml-2 p-1 rounded transition-all duration-200 ${
                          account.featured 
                            ? 'text-yellow-500 hover:text-yellow-600 bg-yellow-50 hover:bg-yellow-100' 
                            : 'text-gray-400 hover:text-yellow-500 hover:bg-yellow-50'
                        }`}
                        title={account.featured ? "注目から外す" : "注目に追加"}
                      >
                        <Star className={`w-5 h-5 transition-all duration-200 ${
                          account.featured 
                            ? 'fill-current text-yellow-500' 
                            : 'stroke-current fill-none text-gray-400 hover:text-yellow-500'
                        }`} />
                      </button>
                    )}
                  </h3>
                  <p className="text-gray-600">@{accountData.username}</p>
                </div>

                {/* アカウントプロフィール（実データ表示） */}
                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                  <h4 className="font-semibold text-gray-900 mb-3">アカウントプロフィール</h4>
                  <div>
                    <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                      {accountData.bio || 'プロフィール情報が設定されていません'}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-gray-200">
                    <div className="flex items-center space-x-2 text-sm">
                      <TrendingUp className="h-4 w-4 text-red-500" />
                      <span className="text-gray-600">フォロワー数:</span>
                      <span className="font-bold text-lg text-blue-600">{parseInt(accountData.followers).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 右側: 収集元 / 初回データ取得 / 最終更新 + ボタン */}
            <div className="text-right space-y-3">
              <div>
                <div className="text-sm text-gray-600">収集元</div>
                <div className="text-sm font-medium text-gray-900">{accountData.dataSource}</div>
              </div>
              <div>
                <div className="text-sm text-gray-600">初回データ取得</div>
                <div className="text-sm font-medium text-gray-900">{formatDate(accountData.firstDataCollection)}</div>
              </div>
              <div>
                <div className="text-sm text-gray-600">最終更新</div>
                <div className="text-sm font-medium text-gray-900">{formatDate(accountData.lastUpdate)}</div>
              </div>
              

            </div>
          </div>
        </div>

        {/* 2. 中段2カラム: ステータス設定 + タグ管理 */}
        <div className="grid grid-cols-2 gap-6">
          {/* 左: ステータス設定 */}
          <div className="rounded-lg border bg-white shadow-sm p-6">
            <h3 className="font-semibold text-gray-900 mb-2">ステータス設定</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">公開状態</span>
                {isEditMode ? (
                  <button
                    onClick={() => setEditingStatus(editingStatus === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED')}
                    className="px-3 py-1 rounded-lg text-sm font-medium transition-colors bg-gray-100 text-gray-700 hover:bg-gray-200"
                  >
                    {editingStatus === 'PUBLISHED' ? '公開中' : '非公開'}
                  </button>
                ) : (
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      accountData.status === 'PUBLISHED' 
                        ? 'bg-green-100 text-green-600' 
                        : 'bg-gray-100 text-gray-600'
                    }`}>
                      {accountData.status === 'PUBLISHED' ? '公開中' : '非公開'}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-700">優先度</span>
                {isEditMode ? (
                  <select
                    value={editingPriorityLevel}
                    onChange={(e) => setEditingPriorityLevel(e.target.value)}
                    className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="high">高</option>
                    <option value="medium">中</option>
                    <option value="low">低</option>
                  </select>
                ) : (
                  <div className="flex items-center space-x-2">
                    <span className={`px-3 py-1 rounded-lg text-sm font-medium ${getPriorityText(accountData.priority).color}`}>
                      {getPriorityText(accountData.priority).text}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 右: タグ管理 */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">タグ管理</h3>
            
            {isEditMode ? (
              <>
                {/* 編集モード */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {editingTags.length > 0 ? (
                    editingTags.map((tag, index) => (
                      <span key={index} className="px-3 py-1 bg-orange-100 text-orange-700 rounded-lg text-sm font-medium flex items-center gap-1">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-hash w-3 h-3">
                          <line x1="4" x2="20" y1="9" y2="9"></line>
                          <line x1="4" x2="20" y1="15" y2="15"></line>
                          <line x1="10" x2="8" y1="3" y2="21"></line>
                          <line x1="16" x2="14" y1="3" y2="21"></line>
                        </svg>
                        {tag}
                        <button 
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-1 hover:text-orange-900"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-x w-3 h-3">
                            <path d="M18 6 6 18"></path>
                            <path d="m6 6 12 12"></path>
                          </svg>
                        </button>
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-gray-500">タグがありません</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input 
                    placeholder="タグを追加..." 
                    className="flex-1 px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-sm" 
                    type="text" 
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddTag()}
                  />
                  <button 
                    onClick={handleAddTag}
                    className="px-3 py-1 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-plus w-4 h-4">
                      <path d="M5 12h14"></path>
                      <path d="M12 5v14"></path>
                    </svg>
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* 表示モード */}
                <div className="flex flex-wrap gap-2">
                  {accountData.tags && accountData.tags.length > 0 ? (
                    accountData.tags.map((tag, index) => (
                      <span key={index} className="px-3 py-1 bg-orange-100 text-orange-700 rounded-lg text-sm font-medium flex items-center gap-1">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-hash w-3 h-3">
                          <line x1="4" x2="20" y1="9" y2="9"></line>
                          <line x1="4" x2="20" y1="15" y2="15"></line>
                          <line x1="10" x2="8" y1="3" y2="21"></line>
                          <line x1="16" x2="14" y1="3" y2="21"></line>
                        </svg>
                        {tag}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-gray-500">タグがありません</span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 編集モード時の保存・キャンセルボタン */}
        {isEditMode && (
          <div className="flex justify-end gap-3 mb-6">
            <button
              onClick={handleToggleEditMode}
              className="px-4 py-2 bg-gray-500 text-white rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors"
            >
              キャンセル
            </button>
            <button
              onClick={handleSaveEdit}
              disabled={isSaving}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors disabled:opacity-50"
            >
              {isSaving ? '保存中...' : '保存'}
            </button>
          </div>
        )}

        {/* 3. 下段フル幅カード: エンゲージメント統計 */}
        <div className="rounded-lg border bg-white shadow-sm p-6">
          <h3 className="font-semibold text-gray-900 mb-2">エンゲージメント統計</h3>
          <div className="grid grid-cols-3 gap-8">
            {/* エンゲージメント率 */}
            <div className="text-center">
              <div className="text-3xl font-bold text-yellow-600">
                {accountData.engagementRate?.toFixed(1) || '0.0'}%
              </div>
              <div className="text-sm text-gray-600 mt-1">エンゲージメント率</div>
            </div>

            {/* 平均いいね */}
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-900">
                {accountData.avgLikes || 0}
              </div>
              <div className="text-sm text-gray-600 mt-1">平均いいね</div>
            </div>

            {/* 平均返信 */}
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-900">
                {Math.round((accountData.avgLikes || 0) * 0.1)}
              </div>
              <div className="text-sm text-gray-600 mt-1">平均返信</div>
            </div>
          </div>
          
          {/* 下部に注意文を小さく表示 */}
          <div className="mt-6 pt-4 border-t border-gray-200">
            <p className="text-xs text-gray-500 text-center">
              ※ エンゲージメント率は最新30投稿の重み付きエンゲージメント（いいね×1.0、コメント×1.5、リポスト×2.0）に基づいて算出されています。
              データは定期的に更新されます。
            </p>
          </div>
        </div>

        {/* 4. 投稿サンプル */}
        <div className="rounded-lg border bg-white shadow-sm p-6">
          {/* カードヘッダー */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="flex items-center text-lg font-semibold text-gray-900">
              💬 投稿サンプル
            </h3>
            <span className="text-xs text-gray-500">
              取得日: {new Date().toLocaleDateString('ja-JP')}
            </span>
          </div>
          
          {postsLoading ? (
            <div className="text-center py-8">
              <div className="text-gray-500">投稿データを読み込み中...</div>
            </div>
          ) : posts.length > 0 ? (
            <div>
              {/* 投稿リスト */}
              {(showAllPosts ? posts : posts.slice(0, 3)).map((post, index) => (
                <div key={post.id} className="border-b last:border-none py-4">
                  {/* 投稿本文 */}
                  <div className="mb-3">
                    <PostContent 
                      content={post.content} 
                      className="text-gray-800 leading-relaxed"
                      showThreadsStyle={true}
                      authorName={post.author}
                    />
                  </div>
                  
                  {/* 再投稿 */}
                  {post.repost && (
                    <div className="bg-blue-50 rounded-md p-3 text-sm text-gray-600 mt-2">
                      <div className="flex items-center mb-2">
                        <Repeat2 className="w-4 h-4 text-blue-500 mr-1" />
                        <span className="text-xs text-blue-600 font-medium">
                          {post.repostAuthor || post.author}が再投稿
                        </span>
                      </div>
                      <PostContent 
                        content={post.repost} 
                        className="text-sm text-gray-600"
                        showThreadsStyle={true}
                        authorName={post.repostAuthor || post.author}
                      />
                    </div>
                  )}

                  {/* 引用投稿 */}
                  {post.quote && (
                    <div className="bg-gray-50 rounded-md p-3 text-sm text-gray-600 mt-2">
                      <div className="flex items-center mb-2">
                        <MessageCircle className="w-4 h-4 text-gray-500 mr-1" />
                        <span className="text-xs text-gray-600 font-medium">引用投稿</span>
                      </div>
                      <PostContent 
                        content={post.quote} 
                        className="text-sm text-gray-600"
                        showThreadsStyle={true}
                        authorName={post.author}
                      />
                    </div>
                  )}
                  
                  {/* 返信投稿 */}
                  {post.reply && (
                    <div className="bg-green-50 rounded-md p-3 text-sm text-gray-600 mt-2">
                      <div className="flex items-center mb-2">
                        <MessageCircle className="w-4 h-4 text-green-500 mr-1" />
                        <span className="text-xs text-green-600 font-medium">返信投稿</span>
                      </div>
                      <PostContent 
                        content={post.reply} 
                        className="text-sm text-gray-600"
                        showThreadsStyle={true}
                        authorName={post.author}
                      />
                    </div>
                  )}
                  
                  {/* アクション数と投稿日 */}
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <div className="flex items-center space-x-1">
                        <Heart className="w-4 h-4" />
                        <span>{post.likes}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Repeat2 className="w-4 h-4" />
                        <span>{post.reposts}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <MessageCircle className="w-4 h-4" />
                        <span>{post.comments}</span>
                      </div>
                    </div>
                    <span className="text-xs text-gray-500">
                      {formatPostDate(post.date)}
                    </span>
                  </div>
                </div>
              ))}
              
              {/* 展開・折りたたみボタン */}
              {posts.length > 3 && (
                <div className="flex justify-end text-orange-500 hover:underline text-sm cursor-pointer mt-2">
                  <button 
                    onClick={() => setShowAllPosts(!showAllPosts)}
                    className="text-orange-500 hover:underline text-sm cursor-pointer"
                  >
                    {showAllPosts ? '折りたたむ' : 'すべて表示'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="text-gray-500">投稿データがありません</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AccountDetailPage;