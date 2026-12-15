'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  MagnifyingGlassIcon, 
  FunnelIcon, 
  InformationCircleIcon, 
  TrashIcon,
  ArrowTopRightOnSquareIcon,
  UserIcon
} from './ui/Icons/index';

// Note: Using inline SVG for filter icons instead of importing from lucide-react
// to match the exact design specification

// APIレスポンスの型定義
interface User {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  threadsUsername: string;
  threadsFollowers: string;
  status: 'free' | 'premium' | 'cancelled';
  statusDescription: string;
  registrationDate: string;
  lastLogin: string;
}

interface UsersResponse {
  users: User[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalUsers: number;
    adminUsers: number;
    premiumUsers: number;
    freeUsers: number;
  };
}

const UserManagementTab: React.FC = () => {
  // 入力中の検索語と、適用済みの検索語を分離
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    totalUsers: 0,
    adminUsers: 0,
    premiumUsers: 0,
    freeUsers: 0
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });
  // フィルター状態
  const [filterRole, setFilterRole] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [showFilterPanel, setShowFilterPanel] = useState(false);

  // APIからユーザーデータを取得
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        ...(searchTerm && { search: searchTerm }),
        ...(filterRole && filterRole !== 'all' && { role: filterRole }),
        ...(filterStatus && filterStatus !== 'all' && { status: filterStatus })
      });

      const response = await fetch(`/api/admin/users?${params}`);
      
      if (!response.ok) {
        throw new Error('ユーザーデータの取得に失敗しました');
      }

      const data: UsersResponse = await response.json();
      
      setUsers(data.users);
      setSummary(data.summary);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  // 初回読み込みと検索条件変更時にデータを取得
  useEffect(() => {
    fetchUsers();
  }, [pagination.page, searchTerm, filterRole, filterStatus]);

  // フィルタリングされたユーザー（クライアントサイドフィルタリングは不要になったが、互換性のため残す）
  const filteredUsers = useMemo(() => {
    return users;
  }, [users]);

  // ユーザー数の計算
  const userCount = summary.totalUsers;

  // チェックボックス操作
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedUsers(filteredUsers.map(user => user.id));
    } else {
      setSelectedUsers([]);
    }
  };

  const handleSelectUser = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedUsers(prev => [...prev, userId]);
    } else {
      setSelectedUsers(prev => prev.filter(id => id !== userId));
    }
  };

  // ステータスのスタイル
  const getStatusStyle = (status: User['status']) => {
    switch (status) {
      case 'free':
        return 'bg-info/10 text-info';
      case 'premium':
        return 'bg-success/10 text-success';
      case 'cancelled':
        return 'bg-danger/10 text-danger';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  // ステータスのテキスト
  const getStatusText = (status: User['status']) => {
    switch (status) {
      case 'free':
        return '無料期間';
      case 'premium':
        return '有料会員';
      case 'cancelled':
        return '解約済み';
      default:
        return '不明';
    }
  };

  // ユーザーアイコンの生成
  const getUserInitial = (name: string) => {
    return name.charAt(0);
  };

  return (
    <div className="space-y-6 pt-6">
      {/* ヘッダー */}


      {/* 検索 & フィルター */}
      <div className="space-y-4">
        {/* 検索バー */}
        <div className="flex-1 relative">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-search absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.3-4.3"></path>
          </svg>
          <input 
            placeholder="名前、メールアドレス、ユーザー名で検索..." 
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            type="text" 
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setPagination(prev => ({ ...prev, page: 1 }));
                setSearchTerm(searchInput);
              }
            }}
            disabled={loading}
          />
        </div>
        <div>
          <button 
            className="w-full px-4 py-2 border rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
            onClick={() => setShowFilterPanel(!showFilterPanel)}
            disabled={loading}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-filter w-4 h-4">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
            </svg>
            フィルター
          </button>
        </div>
        {/* フィルターパネル（折りたたみ可能） */}
        {showFilterPanel && (
          <div className="p-4 bg-slate-50 rounded-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">役割</label>
                <select 
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                  value={filterRole}
                  onChange={(e) => {
                    setFilterRole(e.target.value);
                    setPagination(prev => ({ ...prev, page: 1 }));
                  }}
                >
                  <option value="all">すべて</option>
                  <option value="ADMIN">管理者</option>
                  <option value="USER">一般ユーザー</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">ステータス</label>
                <select 
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                  value={filterStatus}
                  onChange={(e) => {
                    setFilterStatus(e.target.value);
                    setPagination(prev => ({ ...prev, page: 1 }));
                  }}
                >
                  <option value="all">すべて</option>
                  <option value="premium">有料会員</option>
                  <option value="free">無料期間</option>
                  <option value="cancelled">解約済み</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ローディング表示 */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <span className="ml-3 text-gray-600">読み込み中...</span>
        </div>
      )}

      {/* エラー表示 */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center gap-2 text-red-800">
            <InformationCircleIcon className="h-5 w-5" />
            <span className="font-medium">エラーが発生しました</span>
          </div>
          <p className="text-red-700 mt-1">{error}</p>
          <button
            onClick={fetchUsers}
            className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            再試行
          </button>
        </div>
      )}

      {/* ユーザー一覧テーブル - デスクトップ表示 */}
      {!error && (
        <div className="hidden lg:block bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="w-12 px-6 py-3">
                    <input
                      type="checkbox"
                      checked={selectedUsers.length === filteredUsers.length && filteredUsers.length > 0}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="rounded border-gray-300 text-primary focus:ring-primary"
                    />
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ユーザー
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Threadsアカウント
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ステータス
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    登録日 / 最終ログイン
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {!loading && filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                      <UserIcon className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                      <p className="text-lg font-medium">ユーザーが見つかりません</p>
                      <p className="text-sm">検索条件を変更してお試しください</p>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          checked={selectedUsers.includes(user.id)}
                          onChange={(e) => handleSelectUser(user.id, e.target.checked)}
                          className="rounded border-gray-300 text-primary focus:ring-primary"
                        />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center text-white font-medium">
                            {getUserInitial(user.name)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-900">{user.name}</span>
                              {user.isAdmin && (
                                <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded">
                                  管理者
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-gray-500">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div>
                            <div className="font-medium text-gray-900">{user.threadsUsername}</div>
                            <div className="text-sm text-gray-500">{user.threadsFollowers}</div>
                          </div>
                          <button className="text-gray-400 hover:text-gray-600 transition-colors">
                            <ArrowTopRightOnSquareIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded ${getStatusStyle(user.status)}`}>
                            {getStatusText(user.status)}
                          </span>
                          <div className="text-xs text-gray-500 mt-1">{user.statusDescription}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{user.registrationDate}</div>
                          <div className="text-xs text-gray-500">最終ログイン: {user.lastLogin}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button className="flex items-center gap-1 px-3 py-1 text-sm text-gray-600 bg-gray-100 rounded hover:bg-gray-200 transition-colors">
                            <InformationCircleIcon className="h-4 w-4" />
                            詳細
                          </button>
                          <button className="flex items-center gap-1 px-3 py-1 transition-colors">
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ユーザー一覧 - モバイル表示（カード形式） */}
      {!error && (
        <div className="lg:hidden space-y-4">
          {!loading && filteredUsers.length === 0 ? (
            <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-500">
              <UserIcon className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium">ユーザーが見つかりません</p>
              <p className="text-sm">検索条件を変更してお試しください</p>
            </div>
          ) : (
            filteredUsers.map((user) => (
              <div key={user.id} className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={selectedUsers.includes(user.id)}
                      onChange={(e) => handleSelectUser(user.id, e.target.checked)}
                      className="rounded border-gray-300 text-primary focus:ring-primary mt-1"
                    />
                    <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center text-white font-medium">
                      {getUserInitial(user.name)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-gray-900">{user.name}</span>
                        {user.isAdmin && (
                          <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded">
                            管理者
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-gray-500">{user.email}</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {/* Threadsアカウント */}
                  <div>
                    <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                      Threadsアカウント
                    </div>
                    <div className="flex items-center gap-2">
                      <div>
                        <div className="font-medium text-gray-900">{user.threadsUsername}</div>
                        <div className="text-sm text-gray-500">{user.threadsFollowers}</div>
                      </div>
                      <button className="text-gray-400 hover:text-gray-600 transition-colors">
                        <ArrowTopRightOnSquareIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* ステータス */}
                  <div>
                    <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                      ステータス
                    </div>
                    <div>
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded ${getStatusStyle(user.status)}`}>
                        {getStatusText(user.status)}
                      </span>
                      <div className="text-xs text-gray-500 mt-1">{user.statusDescription}</div>
                    </div>
                  </div>

                  {/* 登録日・最終ログイン */}
                  <div>
                    <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                      登録日 / 最終ログイン
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900">{user.registrationDate}</div>
                      <div className="text-xs text-gray-500">最終ログイン: {user.lastLogin}</div>
                    </div>
                  </div>

                  {/* 操作ボタン */}
                  <div className="flex items-center gap-2 pt-2">
                    <button className="flex items-center gap-1 px-3 py-1 text-sm text-gray-600 bg-gray-100 rounded hover:bg-gray-200 transition-colors">
                      <InformationCircleIcon className="h-4 w-4" />
                      詳細
                    </button>
                    <button className="flex items-center gap-1 px-3 py-1 text-sm text-white bg-danger rounded hover:bg-danger/90 transition-colors">
                      <TrashIcon className="h-4 w-4" />
                      削除
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default UserManagementTab;