import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Database, Eye, EyeOff, Star, StarOff, SquarePen, TrendingUp, Search, Filter, Edit, ExternalLink, ArrowUpDown, ArrowUp, ArrowDown, Info, Check, X } from 'lucide-react';
import { Account, AccountsSummary, AccountsResponse } from '../../../../types';
import ProfileHoverCard from '../../../ui/ProfileHoverCard';
import AccountDetailModal from '../AccountDetailModal';
import AccountDetailPage from '../AccountDetailPage';
import Header from '../../../common/Header';
import MetricCard from '../../../ui/MetricCard';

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
      <div className="relative w-10 h-10">
        <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center text-white font-semibold">
          {fallbackText}
        </div>

      </div>
    );
  }

  return (
    <div className="relative w-10 h-10">
      {isLoading && (
        <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center animate-pulse">
          <div className="w-6 h-6 bg-gray-300 rounded-full"></div>
        </div>
      )}
      {imageLoaded && (
        <img 
          src={`/api/avatar-proxy?url=${encodeURIComponent(src || '')}`} 
          alt={alt} 
          className="w-10 h-10 rounded-full object-cover"
        />
      )}
      {!imageLoaded && !isLoading && (
        <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center text-white font-semibold">
          {fallbackText}
        </div>
      )}

    </div>
  );
};



interface FilterBarProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  selectedStatus: string;
  setSelectedStatus: (status: string) => void;
  categories: string[];
  statuses: string[];
  count: number;
  loading: boolean;
  sortBy: string;
  setSortBy: (value: string) => void;
  sortOrder: 'asc' | 'desc';
  setSortOrder: (value: 'asc' | 'desc') => void;
}

const FilterBar: React.FC<FilterBarProps> = ({
  searchTerm,
  setSearchTerm,
  selectedCategory,
  setSelectedCategory,
  selectedStatus,
  setSelectedStatus,
  categories,
  statuses,
  count,
  loading,
  sortBy,
  setSortBy,
  sortOrder,
  setSortOrder
}) => (
  <div className="bg-white rounded-lg border border-gray-200 p-4">
    <div className="flex items-center gap-3">
      {/* 左: 検索ボックス */}
      <div className="flex items-center gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="アカウント名、表示名、bioで検索…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-80 pl-9 px-3 py-2 border rounded-md text-sm"
          />
        </div>
        {/* ドロップダウンフィルター */}
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="px-3 py-2 border rounded-md text-sm bg-white hover:bg-gray-50"
        >
          <option value="">すべてのステータス</option>
          <option value="published">公開中</option>
          <option value="hidden">非表示</option>
        </select>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3 py-2 border rounded-md text-sm bg-white hover:bg-gray-50"
        >
          <option value="">すべてのカテゴリ</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        {/* 表示設定（プレースホルダ） */}
        <select className="px-3 py-2 border rounded-md text-sm bg-white hover:bg-gray-50">
          <option value="default">表示設定</option>
        </select>
      </div>

      {/* 右: 並び替え */}
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
          className="p-2 border rounded-md text-gray-600 hover:bg-gray-50"
          aria-label={sortOrder === 'asc' ? '昇順' : '降順'}
        >
          {sortOrder === 'asc' ? (
            <ArrowUp className="h-4 w-4" />
          ) : (
            <ArrowDown className="h-4 w-4" />
          )}
        </button>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-3 py-2 border rounded-md text-sm"
        >
          <option value="createdAt">登録日時</option>
          <option value="followers">フォロワー数</option>
          <option value="engagementRate">ER率</option>
          <option value="lastPostDate">最新投稿</option>
        </select>
      </div>
    </div>
    {/* 下部: 件数表示 */}
    <div className="mt-2 text-sm text-black">
      {loading ? '件数の取得中...' : `${count}件のアカウントが見つかりました`}
    </div>
  </div>
);

interface AccountTableProps {
  accounts: Account[];
  selectedAccounts: string[];
  setSelectedAccounts: (accounts: string[]) => void;
  onToggleStatus: (id: string) => void;
  onToggleFeatured: (id: string) => void;
  onEdit: (id: string) => void;
  onViewDetail: (account: Account) => void;
  formatDate: (dateString: string | null | undefined) => string;
  categories: string[];
  onCategoryChange: (id: string, category: string) => void;
  onPriorityChange: (id: string, priority: 'low' | 'normal' | 'high') => void;
}

const AccountTable: React.FC<AccountTableProps> = ({
  accounts,
  selectedAccounts,
  setSelectedAccounts,
  onToggleStatus,
  onToggleFeatured,
  onEdit,
  onViewDetail,
  formatDate,
  categories,
  onCategoryChange,
  onPriorityChange
}) => {
  const [editingAccount, setEditingAccount] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<{[key: string]: {category: string, priority: string}}>({});
  const [showERTooltip, setShowERTooltip] = useState(false);
  const [savingAccount, setSavingAccount] = useState<string | null>(null);

  const handleEditClick = (account: Account) => {
    setEditingAccount(account.id);
    // 一時的な変換ロジック：Boolean値から3段階の優先度に変換
    let priorityValue: 'low' | 'normal' | 'high' = 'normal';
    if (typeof account.priority === 'string') {
      priorityValue = account.priority as 'low' | 'normal' | 'high';
    } else if (typeof account.priority === 'boolean') {
      priorityValue = account.priority ? 'high' : 'normal';
    }
    
    setEditValues({
      ...editValues,
      [account.id]: {
        category: account.category || '',
        priority: priorityValue
      }
    });
  };

  const handleSave = async (accountId: string) => {
    const values = editValues[accountId];
    if (!values) {
      setEditingAccount(null);
      return;
    }

    setSavingAccount(accountId);

    try {
      const response = await fetch(`/api/admin/accounts/${accountId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          category: values.category,
          priority: values.priority
        }),
      });

      if (!response.ok) {
        let errorMessage = 'アカウントの更新に失敗しました';
        try {
          const errorData = await response.json();
          if (errorData.error) {
            errorMessage = `エラー: ${errorData.error}`;
          }
        } catch (e) {
          // JSON解析に失敗した場合はデフォルトメッセージを使用
        }
        throw new Error(errorMessage);
      }

      const updatedAccount = await response.json();
      
      // テーブル表示を更新
      onCategoryChange(accountId, values.category);
      onPriorityChange(accountId, values.priority as 'low' | 'normal' | 'high');
      
      setEditingAccount(null);
      const newEditValues = { ...editValues };
      delete newEditValues[accountId];
      setEditValues(newEditValues);
    } catch (error) {
      console.error('Save error:', error);
      alert(error instanceof Error ? error.message : 'アカウントの更新に失敗しました');
    } finally {
      setSavingAccount(null);
    }
  };

  const handleCancel = () => {
    setEditingAccount(null);
    setEditValues({});
  };

  const updateEditValue = (accountId: string, field: 'category' | 'priority', value: string) => {
    setEditValues({
      ...editValues,
      [accountId]: {
        ...editValues[accountId],
        [field]: value
      }
    });
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedAccounts(accounts.map(account => account.id));
    } else {
      setSelectedAccounts([]);
    }
  };

  const handleSelectAccount = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedAccounts([...selectedAccounts, id]);
    } else {
      setSelectedAccounts(selectedAccounts.filter(accountId => accountId !== id));
    }
  };

  const getRelativeTime = (dateString: string | null | undefined) => {
    if (!dateString) return '不明';
    
    try {
      const now = new Date();
      const date = new Date(dateString);
      
      if (isNaN(date.getTime())) return '不明';
      
      const diffMs = now.getTime() - date.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const diffMonths = Math.floor(diffDays / 30);

      if (diffMonths > 0) {
        return `${diffMonths}ヶ月前`;
      } else if (diffDays > 0) {
        return `${diffDays}日前`;
      } else {
        return '今日';
      }
    } catch (error) {
      return '不明';
    }
  };

  const getPriorityIcon = (priority: string | boolean) => {
    const priorityValue = typeof priority === 'boolean' ? (priority ? 'high' : 'normal') : priority;
    
    switch (priorityValue) {
      case 'high':
        return <Star className="w-4 h-4 text-red-500 fill-current" />;
      case 'normal':
        return <Star className="w-4 h-4 text-orange-500 fill-current" />;
      case 'low':
        return <Star className="w-4 h-4 text-gray-400 fill-current" />;
      default:
        return <Star className="w-4 h-4 text-gray-400 fill-current" />;
    }
  };

  const getPriorityText = (priority: string | boolean) => {
    const priorityValue = typeof priority === 'boolean' ? (priority ? 'high' : 'normal') : priority;
    switch (priorityValue) {
      case 'high':
        return '高';
      case 'normal':
        return '中';
      case 'low':
        return '低';
      default:
        return '中';
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left">
                <input
                  type="checkbox"
                  checked={selectedAccounts.length === accounts.length && accounts.length > 0}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                アカウント
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                カテゴリ
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                フォロワー
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                <div className="flex items-center gap-1 relative">
                  ER率
                  <div 
                    className="relative"
                    onMouseEnter={() => setShowERTooltip(true)}
                    onMouseLeave={() => setShowERTooltip(false)}
                  >
                    <Info className="h-3 w-3 text-gray-400 cursor-help" />
                    {showERTooltip && (
                      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg whitespace-nowrap z-10">
                        最新30投稿の重み付きエンゲージメント率
                        <br />
                        (いいね x1.0, コメント x1.5, リポスト x2.0)
                        <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                      </div>
                    )}
                  </div>
                </div>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                最終投稿
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                ステータス
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                優先度
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                アクション
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {accounts.map((account) => (
              <tr key={account.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <input
                    type="checkbox"
                    checked={selectedAccounts.includes(account.id)}
                    onChange={(e) => handleSelectAccount(account.id, e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center space-x-3">
                    <AvatarImage 
                      src={account.avatar}
                      alt={account.name || account.username || 'Profile'}
                      fallbackText={account.name ? account.name.charAt(0).toUpperCase() : (account.username ? account.username.charAt(0).toUpperCase() : '?')}
                      username={account.username}
                      featured={account.featured}
                    />
                    <div className="relative group">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => onViewDetail(account)}
                          className="font-bold text-gray-900 hover:text-blue-600 transition-colors cursor-pointer text-left"
                        >
                          {account.name || account.username || 'Unknown'}
                        </button>
                        <button
                          onClick={() => onToggleFeatured(account.id)}
                          className={`p-1 rounded transition-all duration-200 ${
                            account.featured 
                              ? 'text-yellow-500 hover:text-yellow-600 bg-yellow-50 hover:bg-yellow-100' 
                              : 'text-gray-400 hover:text-yellow-500 hover:bg-yellow-50'
                          }`}
                          title={account.featured ? "優先度を下げる" : "優先度を上げる"}
                        >
                          <Star className={`w-4 h-4 transition-all duration-200 ${
                            account.featured 
                              ? 'fill-current text-yellow-500' 
                              : 'stroke-current fill-none text-gray-400 hover:text-yellow-500'
                          }`} />
                        </button>
                      </div>
                      <div className="text-sm text-gray-500">@{account.username || 'unknown'}</div>
                      {/* Hover Card */}
                      <div className="absolute left-0 mt-2 z-50 hidden group-hover:block">
                        <ProfileHoverCard account={account} />
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  {editingAccount === account.id ? (
                    <select
                      value={editValues[account.id]?.category || account.category || ''}
                      onChange={(e) => updateEditValue(account.id, 'category', e.target.value)}
                      className="text-xs px-2 py-1 border border-gray-300 rounded-md bg-white hover:bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">カテゴリを選択</option>
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-sm text-gray-900">{account.category || '未設定'}</span>
                  )}
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm">
                    <div className="text-gray-900">{(account.followers || 0).toLocaleString()}</div>
                    <div className="text-gray-500">{(account.following || 0).toLocaleString()} フォロー中</div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm">
                    <div className="text-gray-900">{account.er ? account.er.toFixed(2) : '0.00'}%</div>
                    <div className="text-gray-500">参考値</div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm">
                    <div className="text-gray-900">{getRelativeTime(account.lastPostAt)}</div>
                    <div className="text-gray-500">{formatDate(account.lastPostAt)}</div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    account.status === 'published' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {account.status === 'published' ? '公開中' : '非表示'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {editingAccount === account.id ? (
                    <select
                      value={editValues[account.id]?.priority || (typeof account.priority === 'string' ? account.priority : (account.priority ? 'high' : 'normal'))}
                      onChange={(e) => updateEditValue(account.id, 'priority', e.target.value)}
                      className="text-xs px-2 py-1 border border-gray-300 rounded-md bg-white hover:bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="low">低</option>
                      <option value="normal">中</option>
                      <option value="high">高</option>
                    </select>
                  ) : (
                    <div className="flex items-center justify-center">
                      {getPriorityIcon(account.priority)}
                    </div>
                  )}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center space-x-2">
                    {editingAccount === account.id ? (
                      <>
                        <button
                          onClick={() => handleSave(account.id)}
                          disabled={savingAccount === account.id}
                          className={`p-1 transition-colors ${
                            savingAccount === account.id 
                              ? 'text-gray-300 cursor-not-allowed' 
                              : 'text-gray-400 hover:text-green-600'
                          }`}
                          title={savingAccount === account.id ? "保存中..." : "保存"}
                        >
                          {savingAccount === account.id ? (
                            <div className="w-4 h-4 border-2 border-gray-300 border-t-green-600 rounded-full animate-spin"></div>
                          ) : (
                            <Check className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={handleCancel}
                          className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                          title="キャンセル"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => handleEditClick(account)}
                          className="p-1 text-slate-600 hover:bg-slate-100 rounded"
                          title="編集"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-square-pen w-4 h-4">
                            <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.375 2.625a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4Z"></path>
                          </svg>
                        </button>
                        <button
                          onClick={() => onToggleStatus(account.id)}
                          className="p-1 text-slate-600 hover:bg-slate-100 rounded"
                          title={account.status === 'published' ? "非公開にする" : "公開する"}
                        >
                          {account.status === 'published' ? (
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-eye-off w-4 h-4">
                              <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
                              <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
                              <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
                              <line x1="2" x2="22" y1="2" y2="22"></line>
                            </svg>
                          ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-eye w-4 h-4" aria-hidden="true">
                              <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"></path>
                              <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => onToggleFeatured(account.id)}
                          className="p-1 text-slate-600 hover:bg-slate-100 rounded"
                          title={account.featured ? "注目を解除" : "注目に追加"}
                        >
                          {account.featured ? (
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-star-off w-4 h-4">
                              <path d="M8.34 8.34 2 9.27l5 4.87L5.82 21 12 17.77 18.18 21l-.59-3.43"></path>
                              <path d="M18.42 12.76 22 9.27l-6.91-1L12 2l-1.44 2.91"></path>
                              <line x1="2" x2="22" y1="2" y2="22"></line>
                            </svg>
                          ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-star w-4 h-4">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                            </svg>
                          )}
                        </button>
                        <a
                          href={`https://www.threads.net/@${account.username}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 text-slate-600 hover:bg-slate-100 rounded block"
                          title="Threadsで開く"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-external-link w-4 h-4">
                            <path d="M15 3h6v6"></path>
                            <path d="M10 14 21 3"></path>
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                          </svg>
                        </a>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

AccountTable.displayName = 'AccountTable';

interface AccountManagementDashboardProps {
  onAccountDetailView: (isDetailView: boolean, title?: string, account?: any) => void;
  isEditingTags?: boolean;
}

export interface AccountManagementDashboardRef {
  resetDetailView: () => void;
}

const AccountManagementDashboard = forwardRef<AccountManagementDashboardRef, AccountManagementDashboardProps>(({ onAccountDetailView, isEditingTags }, ref) => {
  const [summary, setSummary] = useState<AccountsSummary | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 日付フォーマット関数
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

  // フィルタ状態
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // ページネーション
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 20;

  // モーダル状態
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // 詳細ページ表示状態
  const [showDetailPage, setShowDetailPage] = useState(false);
  const [detailPageAccount, setDetailPageAccount] = useState<Account | null>(null);

  // データ取得
  const fetchSummary = async () => {
    try {
      // サマリー情報は accounts API のレスポンスに含まれているので、
      // 別途取得する必要はありません
      console.log('Summary data is included in accounts API response');
    } catch (error) {
      console.error('Error fetching summary:', error);
    }
  };

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
        ...(searchTerm && { search: searchTerm }),
        ...(selectedCategory && { category: selectedCategory }),
        ...(selectedStatus && { status: selectedStatus }),
        ...(sortBy && { sortBy }),
        ...(sortOrder && { sortOrder })
      });

      const response = await fetch(`/api/admin/accounts?${params}`);
      if (!response.ok) throw new Error('Failed to fetch accounts');
      
      const data = await response.json();
      
      // デバッグ: APIレスポンスを確認
      console.log('=== API Response Debug ===');
      console.log('Raw API data:', data);
      console.log('First account raw data:', data.accounts?.[0]);
      
      // データを適切な形式に変換
      const transformedAccounts = data.accounts.map((account: any) => {
        const transformed = {
          id: account.id,
          name: account.displayName || '',
          username: account.username,
          bio: account.bio || '',
          email: account.url,
          category: account.category || 'その他',
          followers: parseInt(account.followers) || 0,
          following: parseInt(account.following) || 0,
          er: account.engagementRate || 0,
          lastPostAt: account.lastPostAt || account.updatedAt,
          status: account.status === 'PUBLISHED' ? 'published' : 'hidden',
          priority: account.priority || 'normal', // データベースの実際のpriority値を使用
          featured: account.priority === 'high', // 'high'の場合のみfeaturedをtrue
          avatar: account.avatar,
          createdAt: account.createdAt,
          updatedAt: account.updatedAt
        };
        
        // デバッグ: 変換結果を確認
        if (account.username === 'all_in_ethereum' || account.username === 'noji_btc') {
          console.log(`=== Transform Debug for ${account.username} ===`);
          console.log('Original account data:', account);
          console.log('Transformed data:', transformed);
          console.log('displayName:', account.displayName);
          console.log('username:', account.username);
          console.log('final name:', transformed.name);
        }
        
        return transformed;
      });
      
      setAccounts(transformedAccounts);
      setCategories(data.categories || []);
      setStatuses(data.statuses || []);
      setTotalCount(data.pagination.total);
      
      // サマリー情報を設定
      if (data.metrics) {
        setSummary({
          totalAccounts: data.metrics.totalAccounts || 0,
          published: data.metrics.publishedAccounts || 0,
          featured: data.metrics.priorityAccounts || 0,
          newLast30Days: data.metrics.recentAccounts || 0
        });
      }
      
      setError(null);
    } catch (err) {
      console.error('Error fetching accounts:', err);
      setError('アカウントデータの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  // 初期データ取得
  useEffect(() => {
    fetchSummary();
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [currentPage, searchTerm, selectedCategory, selectedStatus, sortBy, sortOrder]);

  // アカウント詳細画面からのステータス更新イベントを監視
  useEffect(() => {
    const handleAccountStatusUpdate = (event: CustomEvent) => {
      const { accountId, status, priority, tags } = event.detail;
      
      // アカウントリストを更新
      setAccounts(prevAccounts => 
        prevAccounts.map(account => 
          account.id === accountId 
            ? { 
                ...account, 
                status: status === 'PUBLISHED' ? 'published' : 'hidden',
                priority: priority,
                tags: tags
              }
            : account
        )
      );
      
      // サマリー情報も更新
      fetchSummary();
    };

    window.addEventListener('account-status-updated', handleAccountStatusUpdate as EventListener);
    
    return () => {
      window.removeEventListener('account-status-updated', handleAccountStatusUpdate as EventListener);
    };
  }, []);

  // 親コンポーネントから呼び出せるリセット関数を公開
  useImperativeHandle(ref, () => ({
    resetDetailView: () => {
      setShowDetailPage(false);
      setDetailPageAccount(null);
    }
  }));

  // アクションハンドラー
  const handleToggleStatus = async (id: string) => {
    try {
      // 現在のアカウントを取得
      const currentAccount = accounts.find(account => account.id === id);
      if (!currentAccount) {
        throw new Error('Account not found');
      }

      // 現在のステータスに応じて新しいステータスを決定
      const newStatus = currentAccount.status === 'hidden' ? 'PUBLISHED' : 'HIDDEN';
      const newLocalStatus = newStatus === 'PUBLISHED' ? 'published' : 'hidden';

      // APIでステータスを更新
      const response = await fetch(`/api/admin/accounts/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: newStatus
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update account status');
      }

      // ローカル状態を更新
      setAccounts(prevAccounts => 
        prevAccounts.map(account => 
          account.id === id 
            ? { ...account, status: newLocalStatus }
            : account
        )
      );

      // アカウント詳細画面に変更を通知
      const updatedAccount = accounts.find(account => account.id === id);
      if (updatedAccount) {
        const event = new CustomEvent('accountStatusChanged', {
          detail: {
            accountId: id,
            status: newStatus,
            priority: updatedAccount.priority
          }
        });
        window.dispatchEvent(event);
      }

      console.log(`Account status updated to ${newLocalStatus} for account:`, id);
    } catch (error) {
      console.error('Error updating account status:', error);
      setError('アカウントのステータス更新に失敗しました');
    }
  };

  const handleToggleFeatured = async (id: string) => {
    try {
      console.log('Toggle featured for account:', id);
      
      // 現在のアカウントの状態を取得
      const currentAccount = accounts.find(account => account.id === id);
      if (!currentAccount) {
        console.error('Account not found:', id);
        return;
      }

      const newFeaturedStatus = !currentAccount.featured;
      
      // API呼び出し
      const response = await fetch(`/api/admin/accounts/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ featured: newFeaturedStatus }),
      });

      if (!response.ok) {
        // サーバーからのエラーレスポンスを取得
        let errorMessage = '注目アカウントの更新に失敗しました';
        try {
          const errorData = await response.json();
          if (errorData.error) {
            errorMessage = errorData.error;
          }
          if (errorData.code === 'DATABASE_CONNECTION_ERROR') {
            errorMessage += ' ネットワーク接続を確認してください。';
          }
        } catch (parseError) {
          console.error('Error parsing error response:', parseError);
        }
        throw new Error(errorMessage);
      }

      // レスポンスデータを取得
      const updatedAccount = await response.json();

      // ローカル状態を更新（サーバーからの最新データを使用）
      setAccounts(prevAccounts => 
        prevAccounts.map(account => 
          account.id === id ? { ...account, featured: updatedAccount.featured } : account
        )
      );

      console.log('Featured status updated successfully:', updatedAccount.featured);
    } catch (error: any) {
      console.error('Error updating featured status:', error);
      setError(error instanceof Error ? error.message : '注目アカウントの更新に失敗しました');
    }
  };

  const handleEdit = (id: string) => {
    console.log('Edit account:', id);
    // TODO: 編集モーダル実装
  };

  const handleCategoryChange = async (id: string, category: string) => {
    try {
      console.log('Changing category for account:', id, 'to:', category);
      
      // アカウントのカテゴリーを更新
      const response = await fetch(`/api/admin/accounts/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ category }),
      });

      if (!response.ok) {
        throw new Error('Failed to update category');
      }

      // ローカル状態を更新
      setAccounts(prevAccounts => 
        prevAccounts.map(account => 
          account.id === id ? { ...account, category } : account
        )
      );

      console.log('Category updated successfully');
    } catch (error) {
      console.error('Error updating category:', error);
      // エラーハンドリング（必要に応じてトーストやアラートを表示）
    }
  };

  const handlePriorityChange = async (id: string, priority: 'low' | 'normal' | 'high') => {
    try {
      console.log('Changing priority for account:', id, 'to:', priority);
      
      // アカウントの優先度を更新
      const response = await fetch(`/api/admin/accounts/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ priority }),
      });

      if (!response.ok) {
        throw new Error('Failed to update priority');
      }

      // ローカル状態を更新
      setAccounts(prevAccounts =>
        prevAccounts.map(account => 
          account.id === id ? { ...account, priority } : account
        )
      );

      // アカウント詳細画面に変更を通知
      const updatedAccount = accounts.find(account => account.id === id);
      if (updatedAccount) {
        const event = new CustomEvent('account-management-status-updated', {
          detail: {
            accountId: id,
            status: updatedAccount.status === 'published' ? 'PUBLISHED' : 'HIDDEN',
            priority: priority
          }
        });
        window.dispatchEvent(event);
      }

      console.log('Priority updated successfully');
    } catch (error) {
      console.error('Error updating priority:', error);
      // エラーハンドリング（必要に応じてトーストやアラートを表示）
    }
  };

  const handleViewDetail = (account: Account) => {
    console.log('handleViewDetail called with account:', account);
    setDetailPageAccount(account);
    setShowDetailPage(true);
    // 親コンポーネントにアカウント詳細画面の表示を通知
    const updatedDate = account.updatedAt || account.createdAt || new Date().toISOString();
    onAccountDetailView(true, `@${account.username} - 最終更新: ${formatDate(updatedDate)}`, account);
    console.log('State updated: showDetailPage should be true');
  };

  const handleCloseDetailModal = () => {
    setIsDetailModalOpen(false);
    setSelectedAccount(null);
  };

  const handleBackToList = () => {
    setShowDetailPage(false);
    setDetailPageAccount(null);
    // 親コンポーネントにアカウント一覧画面への復帰を通知
    onAccountDetailView(false);
  };

  const handleDeleteAccount = (id: string) => {
    if (confirm('このアカウントを削除しますか？')) {
      console.log('Delete account:', id);
      // TODO: 削除API実装
    }
  };

  const handleEditAccount = (id: string) => {
    console.log('Edit account:', id);
    // TODO: 編集機能実装
  };

  const handleRefreshAccount = (id: string) => {
    console.log('Refresh account data:', id);
    // TODO: データ更新API実装
  };

  // 詳細ページを表示する場合（最優先で処理）
  console.log('showDetailPage:', showDetailPage, 'detailPageAccount:', detailPageAccount);
  if (showDetailPage && detailPageAccount) {

    return (
      <AccountDetailPage
        account={detailPageAccount}
        onBack={handleBackToList}
        onDelete={handleDeleteAccount}
        onEdit={handleEditAccount}
        onRefresh={handleRefreshAccount}
        onToggleFeatured={handleToggleFeatured}
      />
    );
  }

  // ローディング状態の処理
  if (loading && !accounts.length) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">読み込み中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* エラー表示 */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* 上部メトリクスカード */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="総アカウント"
            value={summary.totalAccounts}
            subtitle="登録済み"
            icon={Database}
            iconColor="text-blue-500"
          />
          <MetricCard
            title="公開中"
            value={summary.published}
            subtitle="表示中"
            icon={Eye}
            iconColor="text-green-500"
          />
          <MetricCard
            title="注目"
            value={summary.featured}
            subtitle="おすすめ"
            icon={Star}
            iconColor="text-orange-500"
          />
          <MetricCard
            title="30日内追加"
            value={summary.newLast30Days}
            subtitle="新規追加"
            icon={TrendingUp}
            iconColor="text-orange-500"
          />
        </div>
      )}

      {/* フィルタ & 検索バー */}
      <FilterBar
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        selectedStatus={selectedStatus}
        setSelectedStatus={setSelectedStatus}
        categories={categories}
        statuses={statuses}
        count={totalCount}
        loading={loading}
        sortBy={sortBy}
        setSortBy={setSortBy}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
      />

      {/* アカウント一覧テーブル */}
      <AccountTable
        accounts={accounts}
        selectedAccounts={selectedAccounts}
        setSelectedAccounts={setSelectedAccounts}
        onToggleStatus={handleToggleStatus}
        onToggleFeatured={handleToggleFeatured}
        onEdit={handleEdit}
        onViewDetail={handleViewDetail}
        formatDate={formatDate}
        categories={categories}
        onCategoryChange={handleCategoryChange}
        onPriorityChange={handlePriorityChange}
      />

      {/* ページネーション */}
      {totalCount > itemsPerPage && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-700">
            {((currentPage - 1) * itemsPerPage) + 1} - {Math.min(currentPage * itemsPerPage, totalCount)} / {totalCount} 件
          </p>
          <div className="flex space-x-2">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              前へ
            </button>
            <button
              onClick={() => setCurrentPage(currentPage + 1)}
              disabled={currentPage * itemsPerPage >= totalCount}
              className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              次へ
            </button>
          </div>
        </div>
      )}

      {/* 一括操作ボタン */}
      {selectedAccounts.length > 0 && (
        <div className="fixed bottom-6 right-6 bg-white rounded-lg shadow-lg p-4 border">
          <div className="flex items-center space-x-3">
            <span className="text-sm text-gray-600">{selectedAccounts.length}件選択中</span>
            <button
              onClick={() => {
                if (confirm(`選択した${selectedAccounts.length}件のアカウントを一括操作しますか？`)) {
                  console.log('Bulk action for accounts:', selectedAccounts);
                  setSelectedAccounts([]);
                }
              }}
              className="px-3 py-1 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-700"
            >
              一括操作
            </button>
          </div>
        </div>
      )}

      {/* アカウント詳細モーダル */}
      {selectedAccount && (
        <AccountDetailModal
          account={selectedAccount}
          isOpen={isDetailModalOpen}
          onClose={handleCloseDetailModal}
          onToggleFeatured={handleToggleFeatured}
        />
      )}
    </div>
  );
});

AccountManagementDashboard.displayName = 'AccountManagementDashboard';

export default AccountManagementDashboard;