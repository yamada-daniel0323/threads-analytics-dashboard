import React, { useState, useEffect, useRef } from 'react';
import AdminSidebar from '../AdminSidebar';
import DataCollectionTab from '../DataCollectionTab';
import AccountManagementTab from '../AccountManagementTab';
import UserManagementTab from '../../../UserManagementTab';
import SettingsTab from '../SettingsTab';
import Header from '../../../common/Header';
import MetricCard from '../../../ui/MetricCard';
import AccountSyncModal from '../AccountSyncModal';
import AccountAddModal from '../AccountAddModal';
import { AccountManagementDashboardRef } from '../AccountManagementDashboard';
import {
  DashboardIcon,
  DatabaseIcon,
  UserGroupIcon,
  UsersIcon,
  CogIcon,
  PlayIcon,
  DownloadIcon,
  ArrowDownTrayIcon,
  UploadIcon,
  BellIcon,
  UserIcon,
  ClockIcon,
  TrashIcon,
  PencilIcon,
  RefreshIcon,
  ArrowTopRightOnSquareIcon
} from '../../../ui/Icons/index';
import { MenuItem, QuickAction } from '../../../../types';
import { Plus, Download, RefreshCw, Users, Clock, UserCheck, User, Database, Play } from 'lucide-react';
import { getKeywords, runKeywordNow, getCollectionHistory, importAccounts, runCSVAccountsScraping } from '../../../../lib/services/adminApi';

interface DashboardData {
  recentJobs: {
    id: string;
    keyword: string;
    status: 'COMPLETED' | 'FAILED' | 'STOPPED' | 'PENDING' | 'RUNNING';
    startTime: string;
    endTime?: string;
    accountsCollected: number;
    duration?: number;
  }[];
  newUsers: {
    id: string;
    username: string;
    followers: string;
    category?: string;
    createdAt: string;
  }[];
  topCategories: {
    category: string;
    count: number;
    percentage: number;
  }[];
  quickStats: {
    totalProfiles: number;
    totalKeywords: number;
    activeJobs: number;
    todayCollections: number;
  };
  userStats?: {
    totalUsers: number;
    paidUsers: number;
    trialUsers: number;
    weeklyNewUsers: number;
  };
  profileStats?: {
    totalProfiles: number;
    publicProfiles: number;
    weeklyCollections: number;
  };
  systemStats?: {
    successRate: number;
    totalJobs: number;
    successfulJobs: number;
    runningJobs: number;
  };
}

interface AdminDashboardProps {
  initialTab?: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ initialTab = 'dashboard' }) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notifyMessage, setNotifyMessage] = useState('');
  const [notifySaving, setNotifySaving] = useState(false);
  // 追加モーダルの状態管理
  const [addModalOpen, setAddModalOpen] = useState(false);
  
  // アカウント詳細画面の状態管理
  const [isAccountDetailView, setIsAccountDetailView] = useState(false);
  const [accountDetailTitle, setAccountDetailTitle] = useState('');
  const [selectedAccount, setSelectedAccount] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState<'refresh' | 'threads' | null>(null);
  
  // タグ編集の状態管理
  const [isEditingTags, setIsEditingTags] = useState(false);

  // 削除確認の表示状態
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  
  // 編集状態の管理
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // プルダウン編集の状態管理
  const [isEditingDropdown, setIsEditingDropdown] = useState(false);
  const [editingStatus, setEditingStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [editingPriority, setEditingPriority] = useState<'high' | 'medium' | 'low'>('high');
  
  // タグ編集の状態管理
  const [newTag, setNewTag] = useState('');

  // URLとタブの同期（Pages Router）
  try {
    // next/router は Pages Router でのみ利用
    // 動的ルート /admin/[tab] に同期させる
    // shallow push で状態を保つ
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useRouter } = require('next/router');
    const router = useRouter();
    React.useEffect(() => {
      if (router?.pathname?.startsWith('/admin')) {
        if (router.query?.tab !== activeTab) {
          router.replace(`/admin/${activeTab}`, undefined, { shallow: true });
        }
      }
    }, [activeTab]);
  } catch {
    // App Router 環境などでは無視
  }
  
  // データ同期モーダルの状態管理
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // AccountManagementDashboardのref
  const accountManagementRef = useRef<AccountManagementDashboardRef>(null);

  // データを取得する関数
  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/dashboard');
      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
      }
      const data = await response.json();
      setDashboardData(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  // コンポーネントマウント時にデータを取得
  useEffect(() => {
    fetchDashboardData();
  }, []);

  // 編集状態変更のイベントリスナー
  useEffect(() => {
    const handleEditingStateChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setHasUnsavedChanges(detail.hasChanges);
    };

    const handleSavingStateChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setIsSaving(detail.isSaving);
    };

    window.addEventListener('account-editing-state-changed', handleEditingStateChange as EventListener);
    window.addEventListener('account-saving-state-changed', handleSavingStateChange as EventListener);
    return () => {
      window.removeEventListener('account-editing-state-changed', handleEditingStateChange as EventListener);
      window.removeEventListener('account-saving-state-changed', handleSavingStateChange as EventListener);
    };
  }, []);

  // カスタムタブ切り替え関数（アカウント詳細状態をリセット）
  const handleTabChange = (tab: string) => {
    // アカウント詳細画面の状態をリセット
    if (isAccountDetailView) {
      setIsAccountDetailView(false);
      setAccountDetailTitle('');
      // AccountManagementDashboardの詳細画面もリセット
      if (accountManagementRef.current) {
        accountManagementRef.current.resetDetailView();
      }
    }
    // タブを切り替え
    setActiveTab(tab);
  };

  // クイックアクション: データ収集開始
  const handleStartDataCollection = async () => {
    if (actionLoading) return;
    try {
      setActionLoading('threads');
      const { keywords } = await getKeywords({ isActive: true, limit: 1000 });
      const activeKeywords = keywords.filter(k => k.isActive);
      if (activeKeywords.length === 0) {
        alert('有効なキーワードがありません。先にキーワードを設定してください。');
        return;
      }
      const confirmStart = window.confirm(`有効なキーワード ${activeKeywords.length} 件を即時実行します。よろしいですか？`);
      if (!confirmStart) return;
      await Promise.all(
        activeKeywords.map(k => runKeywordNow(k.id, { source: 'run_all_active' }).catch(err => console.error('キーワード実行エラー:', err)))
      );
      await fetchDashboardData();
      alert('データ収集を開始しました。進捗はデータ収集管理タブで確認できます。');
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'データ収集開始中にエラーが発生しました');
    } finally {
      setActionLoading(null);
    }
  };

  // 削除確認ハンドラ（実データ削除は行わない）
  const handleConfirmDelete = () => {
    if (!selectedAccount?.id) {
      alert('アカウントが選択されていません');
      return;
    }

    (async () => {
      try {
        const resp = await fetch(`/api/admin/accounts/${selectedAccount.id}`, {
          method: 'DELETE',
        });
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          throw new Error(err.error || '削除に失敗しました');
        }
        alert('アカウントを削除しました');
        // 詳細ビューを閉じて一覧へ戻す
        accountManagementRef.current?.resetDetailView();
        setIsAccountDetailView(false);
        setSelectedAccount(null);
        setShowDeleteConfirm(false);
        // ダッシュボード統計などを更新
        await fetchDashboardData();
      } catch (e) {
        console.error('削除エラー:', e);
        alert(e instanceof Error ? e.message : '削除に失敗しました');
      }
    })();
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  // クイックアクション: レポートをダウンロード（収集履歴CSV）
  const handleDownloadReport = async () => {
    if (actionLoading) return;
    try {
      setActionLoading('refresh');
      const history = await getCollectionHistory({ page: 1, limit: 1000, sortBy: 'startTime', sortOrder: 'desc' });
      const headers = [
        'jobId','keyword','status','startTime','endTime','duration','accountsCollected','executionType','priority','errorMessage'
      ];
      const escapeCSV = (val: any) => {
        if (val === null || val === undefined) return '';
        const str = String(val);
        if (/[",\n]/.test(str)) return '"' + str.replace(/"/g, '""') + '"';
        return str;
      };
      const rows = history.items.map(item => [
        item.jobId,
        item.keyword,
        item.status,
        item.startTime,
        item.endTime || '',
        item.duration,
        item.accountsCollected,
        item.executionType,
        item.priority,
        item.errorMessage || ''
      ].map(escapeCSV).join(','));
      const csvContent = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `collection_history_report_${new Date().toISOString().slice(0,10)}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'レポート生成中にエラーが発生しました');
    } finally {
      setActionLoading(null);
    }
  };

  // 収集履歴エクスポート（直近50件をダウンロード）
  const handleExportRecentHistory = async () => {
    if (actionLoading) return;
    try {
      setActionLoading('refresh');
      // 直近50件だけ取得
      const history = await getCollectionHistory({ page: 1, limit: 50, sortBy: 'startTime', sortOrder: 'desc' });
      const headers = [
        'jobId','keyword','status','startTime','endTime','duration','accountsCollected','executionType','priority','errorMessage'
      ];
      const escapeCSV = (val: any) => {
        if (val === null || val === undefined) return '';
        const str = String(val);
        if (/[",\n]/.test(str)) return '"' + str.replace(/"/g, '""') + '"';
        return str;
      };
      const rows = history.items.map(item => [
        item.jobId,
        item.keyword,
        item.status,
        item.startTime,
        item.endTime || '',
        item.duration,
        item.accountsCollected,
        item.executionType,
        item.priority,
        item.errorMessage || ''
      ].map(escapeCSV).join(','));
      const csvContent = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `collection_history_recent50_${new Date().toISOString().slice(0,10)}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : '履歴エクスポート中にエラーが発生しました');
    } finally {
      setActionLoading(null);
    }
  };

  // クイックアクション: アカウント一括インポート（管理タブへ遷移）
  const handleAccountBulkImport = () => {
    if (actionLoading) return;
    handleTabChange('accounts');
  };

  // クイックアクション: ユーザーへお知らせ（プレースホルダー）
  const handleNotifyUsers = () => {
    if (actionLoading) return;
    setNotifyMessage('');
    setNotifyModalOpen(true);
  };

  // データ更新ボタンのハンドラー
  const handleRefreshData = async () => {
    if (!selectedAccount?.id) {
      alert('アカウントが選択されていません');
      return;
    }

    try {
      setActionLoading('refresh');
      const response = await fetch(`/api/admin/accounts/${selectedAccount.id}/refresh`, {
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
      await fetchDashboardData();
    } catch (error) {
      console.error('データ更新エラー:', error);
      alert('データ更新に失敗しました');
    } finally {
      setActionLoading(null);
    }
  };

  // Threadsで開くボタンのハンドラー
  const handleOpenInThreads = async () => {
    if (!selectedAccount?.id) {
      alert('アカウントが選択されていません');
      return;
    }

    try {
      setActionLoading('threads');
      const response = await fetch(`/api/admin/accounts/${selectedAccount.id}/threads-url`);
      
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
    } finally {
      setActionLoading(null);
    }
  };

  // タグ編集モードの切り替え
  const handleToggleTagEdit = () => {
    setIsEditingTags(!isEditingTags);
  };

  // プルダウン編集モードの切り替え
  const handleToggleDropdownEdit = () => {
    if (selectedAccount) {
      // AccountDetailPageの編集モードを切り替えるイベントを発火
      const event = new CustomEvent('toggle-account-edit-mode', {
        detail: { accountId: selectedAccount.id }
      });
      window.dispatchEvent(event);
    }
  };

  // プルダウン編集の保存
  const handleSaveDropdownEdit = async () => {
    if (!selectedAccount) return;

    try {
      setIsSaving(true);
      
      // ステータス更新
      const statusResponse = await fetch(`/api/admin/accounts/${selectedAccount.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: editingStatus })
      });

      // 優先度更新
      const priorityResponse = await fetch(`/api/admin/accounts/${selectedAccount.id}/priority`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priority: editingPriority })
      });

      // タグ更新
      const tagsResponse = await fetch(`/api/admin/accounts/${selectedAccount.id}/tags`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: selectedAccount.tags || [] })
      });

      if (statusResponse.ok && priorityResponse.ok && tagsResponse.ok) {
        // 成功時にselectedAccountを更新
        setSelectedAccount({
          ...selectedAccount,
          status: editingStatus,
          priority: editingPriority,
          tags: selectedAccount.tags
        });
        setIsEditingDropdown(false);
        setNewTag('');
        alert('保存しました');
      } else {
        alert('保存に失敗しました');
      }
    } catch (error) {
      console.error('保存エラー:', error);
      alert('保存に失敗しました');
    } finally {
      setIsSaving(false);
    }
  };

  // プルダウン編集のキャンセル
  const handleCancelDropdownEdit = () => {
    setIsEditingDropdown(false);
  };



  const handleSendNotification = () => {
    if (!notifyMessage.trim()) return;
    setNotifySaving(true);
    const key = 'admin_notifications';
    const isStorageAvailable = () => {
      try {
        const testKey = '__storage_test__';
        localStorage.setItem(testKey, '1');
        localStorage.removeItem(testKey);
        return true;
      } catch {
        return false;
      }
    };

    if (!isStorageAvailable()) {
      setNotifySaving(false);
      alert('ブラウザのストレージが利用できないため、お知らせの保存に失敗しました');
      return;
    }

    try {
      const raw = localStorage.getItem(key);
      let existing: any = [];
      try {
        const parsed = JSON.parse(raw || '[]');
        existing = Array.isArray(parsed) ? parsed : [];
      } catch {
        existing = [];
      }
      existing.push({ message: notifyMessage.trim(), date: new Date().toISOString() });
      try {
        localStorage.setItem(key, JSON.stringify(existing));
        setNotifySaving(false);
        setNotifyModalOpen(false);
        setNotifyMessage('');
        alert('お知らせを仮保存しました（API連携は後日実装）。');
      } catch (e) {
        console.error(e);
        setNotifySaving(false);
        alert('お知らせの保存に失敗しました（保存領域の容量不足など）');
      }
    } catch (err) {
      console.error(err);
      setNotifySaving(false);
      alert('お知らせの保存処理で予期せぬエラーが発生しました');
    }
  };

  // クイックアクション: システム設定へ遷移
  const handleSystemSettings = () => {
    if (actionLoading) return;
    handleTabChange('settings');
  };

  // データ同期モーダルを開く
  const handleOpenSyncModal = () => {
    setSyncModalOpen(true);
  };

  // データ同期モーダルを閉じる
  const handleCloseSyncModal = () => {
    if (isSyncing) return;
    setSyncModalOpen(false);
  };

  // アカウント追加モーダル
  const handleOpenAddModal = () => setAddModalOpen(true);
  const handleCloseAddModal = () => setAddModalOpen(false);

  // データ同期実行
  const handleSyncAccounts = async (syncType: 'active' | 'published' | 'all') => {
    try {
      setIsSyncing(true);
      
      const response = await fetch('/api/admin/accounts/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ syncType }),
      });

      if (!response.ok) {
        throw new Error('データ同期に失敗しました');
      }

      const result = await response.json();
      
      setSyncModalOpen(false);
      alert(`データ同期を開始しました。処理が完了するまで数分かかる場合があります。`);
      
      // ダッシュボードデータを更新
      await fetchDashboardData();
    } catch (error) {
      console.error('データ同期エラー:', error);
      alert(error instanceof Error ? error.message : 'データ同期に失敗しました');
    } finally {
      setIsSyncing(false);
    }
  };

  // 全有効キーワードを即時実行
  const handleRunAllActiveKeywords = async () => {
    if (actionLoading) return;
    try {
      setActionLoading('threads');
      const { keywords } = await getKeywords({ isActive: true, limit: 1000 });
      const activeKeywords = keywords.filter(k => k.isActive);
      // 既に実行中のキーワードは除外して、未実行のみ開始する
      const pendingKeywords = activeKeywords.filter(k => k.status !== 'running');
      if (activeKeywords.length === 0) {
        alert('有効なキーワードがありません。');
        return;
      }
      const confirmAll = window.confirm(`有効なキーワード${activeKeywords.length}件のうち、未実行(${pendingKeywords.length})件を即時開始します。よろしいですか？`);
      if (!confirmAll) return;
      if (pendingKeywords.length === 0) {
        alert('すべての有効キーワードが既に実行中です。データ収集管理タブから停止後に再度お試しください。');
      } else {
        const results = await Promise.all(
          pendingKeywords.map(k => runKeywordNow(k.id, { source: 'run_all_active' })
            .then(r => ({ id: k.id, ok: true }))
            .catch(err => {
              console.error('キーワード実行エラー:', err);
              return { id: k.id, ok: false, err };
            })
          )
        );
        const okCount = results.filter(r => r.ok).length;
        const ngCount = results.length - okCount;
        alert(`未実行${pendingKeywords.length}件のうち、開始成功: ${okCount}件 / 失敗: ${ngCount}件。進捗はデータ収集管理タブで確認できます。`);
      }
      await fetchDashboardData();
    } catch(e) {
      alert(e instanceof Error ? e.message : '実行時にエラーが発生しました');
    } finally {
      setActionLoading(null);
    }
  };

  // 現在の日時を取得
  const getCurrentDateTime = () => {
    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    return `${month}/${day} ${hours}:${minutes}`;
  };

  // 時間の相対表示を取得
  const getRelativeTime = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffHours > 0) {
      return `${diffHours}時間前`;
    } else if (diffMinutes > 0) {
      return `${diffMinutes}分前`;
    } else {
      return '今';
    }
  };

  // サンプルデータは削除し、APIからのデータのみを使用します

  const menuItems: MenuItem[] = [
    { id: 'dashboard', name: 'ダッシュボード', icon: <DashboardIcon className="w-5 h-5" /> },
    { id: 'data', name: 'データ収集管理', icon: <DatabaseIcon className="w-5 h-5" /> },
    { id: 'accounts', name: 'アカウント管理', icon: <UserGroupIcon className="w-5 h-5" /> },
    { id: 'users', name: 'ユーザー管理', icon: <UsersIcon className="w-5 h-5" /> },
    { id: 'settings', name: '設定', icon: <CogIcon className="w-5 h-5" /> },
  ];

  const quickActions: QuickAction[] = [
    { icon: <PlayIcon className="w-5 h-5" />, title: 'データ収集を開始', onClick: () => console.log('データ収集開始') },
    { icon: <DownloadIcon className="w-5 h-5" />, title: 'レポートをダウンロード', onClick: () => console.log('レポートダウンロード') },
    { icon: <UploadIcon className="w-5 h-5" />, title: 'アカウント一括レポート', onClick: () => console.log('一括レポート') },
    { icon: <BellIcon className="w-5 h-5" />, title: 'ユーザーへお知らせ', onClick: () => console.log('お知らせ送信') },
    { icon: <CogIcon className="w-5 h-5" />, title: 'システム設定', onClick: () => console.log('システム設定') },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-success';
      case 'running': return 'text-secondary';
      case 'pending': return 'text-warning';
      case 'failed': return 'text-danger';
      case 'stopped': return 'text-gray-600';
      default: return 'text-gray-600';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'COMPLETED': return '完了';
      case 'RUNNING': return '実行中';
      case 'PENDING': return '待機中';
      case 'FAILED': return '失敗';
      case 'STOPPED': return '停止';
      default: return '不明';
    }
  };

  const getUserStatusColor = (followers: string) => {
    const followerCount = parseInt(followers);
    if (followerCount > 10000) {
      return 'bg-success/10 text-success';
    } else if (followerCount > 1000) {
      return 'bg-secondary/10 text-secondary';
    } else {
      return 'bg-gray-100 text-gray-800';
    }
  };

  const getUserStatusText = (followers: string) => {
    const followerCount = parseInt(followers);
    if (followerCount > 10000) {
      return '人気';
    } else if (followerCount > 1000) {
      return '注目';
    } else {
      return '新規';
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-gray-50">
        <AdminSidebar 
          activeTab={activeTab} 
          setActiveTab={handleTabChange} 
          menuItems={menuItems} 
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
            <p className="mt-4 text-gray-600">データを読み込み中...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen bg-gray-50">
        <AdminSidebar 
          activeTab={activeTab} 
          setActiveTab={handleTabChange} 
          menuItems={menuItems} 
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-red-600 mb-4">エラーが発生しました: {error}</p>
            <button 
              onClick={fetchDashboardData}
              className="px-4 py-2 bg-primary text-white rounded hover:bg-primary-dark"
            >
              再試行
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* モバイル用オーバーレイ */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* サイドバー */}
      <div className={`
        fixed lg:static inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <AdminSidebar 
          activeTab={activeTab} 
          setActiveTab={handleTabChange} 
          menuItems={menuItems} 
        />
      </div>

      {/* メインコンテンツ */}
      <div className="flex-1 flex flex-col overflow-hidden lg:ml-0">
        {/* ヘッダー */}
        <Header
          title={
            isAccountDetailView ? 'アカウント詳細' :
            activeTab === 'dashboard' ? 'ダッシュボード' :
            activeTab === 'data' ? 'データ収集管理' :
            activeTab === 'accounts' ? 'アカウント管理' :
            activeTab === 'users' ? 'ユーザー管理' :
            activeTab === 'settings' ? '設定' : 'ダッシュボード'
          }
          subtitle={isAccountDetailView ? accountDetailTitle : undefined}
          showLogo={false}
          showMenuButton={true}
          onMenuClick={() => setSidebarOpen(true)}
          showBackButton={isAccountDetailView}
          onBackClick={() => {
            // AccountManagementDashboardの詳細表示状態をリセット
            accountManagementRef.current?.resetDetailView();
            // AdminDashboardの状態をリセット
            setIsAccountDetailView(false);
            setActiveTab('accounts');
          }}
          actions={
            isAccountDetailView ? [
              {
                label: isSaving ? '保存中...' : '保存',
                onClick: () => {
                  // AccountDetailPageの保存関数を呼び出す
                  if (accountManagementRef.current && !isSaving) {
                    // 保存処理をトリガー
                    const event = new CustomEvent('save-account-details');
                    window.dispatchEvent(event);
                  }
                },
                variant: hasUnsavedChanges && !isSaving ? 'primary' : 'secondary',
                icon: <RefreshCw className={`w-4 h-4 ${isSaving ? 'animate-spin' : ''}`} />
              }
            ] : activeTab === 'dashboard' ? [] : activeTab === 'data' ? [
              {
                label: '履歴エクスポート',
                onClick: handleExportRecentHistory,
                variant: 'secondary',
                icon: <ArrowDownTrayIcon className="w-4 h-4" />
              },
              {
                label: '全有効キーワードを実行',
                onClick: handleRunAllActiveKeywords,
                variant: 'primary',
                icon: <PlayIcon className="w-4 h-4" />,
              }
            ] : activeTab === 'accounts' ? [
              {
                label: '追加',
                onClick: handleOpenAddModal,
                variant: 'secondary',
                icon: <Plus className="w-4 h-4" />
              },
              {
                label: 'エクスポート',
                onClick: () => console.log('エクスポート'),
                variant: 'secondary',
                icon: <Download className="w-4 h-4" />
              },
              {
                label: 'データ同期',
                onClick: handleOpenSyncModal,
                variant: 'secondary',
                icon: <RefreshCw className="w-4 h-4" />
              }
            ] : []
          }
          rightContent={
            isAccountDetailView ? (
              <div className="flex justify-end items-center space-x-2 h-20">
                {showDeleteConfirm ? (
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-red-600 mr-2">削除しますか？</span>
                    <button onClick={handleConfirmDelete} className="px-3 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700">削除</button>
                    <button onClick={handleCancelDelete} className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50">取消</button>
                  </div>
                ) : (
                  <button 
                    onClick={() => setShowDeleteConfirm(true)}
                    className="inline-flex items-center px-4 py-2 h-10 rounded-lg text-sm font-medium transition-colors bg-white text-gray-700 hover:bg-red-50"
                  >
                    <span className="mr-2 flex items-center"><TrashIcon className="w-4 h-4 text-red-500" /></span>
                  </button>
                )}
                {isEditingTags ? (
                  <div className="flex space-x-2">
                    <button 
                      onClick={() => setIsEditingTags(false)}
                      className="inline-flex items-center px-4 py-2 h-10 rounded-lg text-sm font-medium transition-colors bg-gray-500 text-white hover:bg-gray-600"
                    >
                      キャンセル
                    </button>
                    <button 
                       onClick={() => setIsEditingTags(false)}
                       className="inline-flex items-center px-4 py-2 h-10 rounded-lg text-sm font-medium transition-colors bg-orange-500 text-white hover:bg-orange-600"
                     >
                       保存
                     </button>
                  </div>
                ) : (
                  <button 
                    onClick={handleToggleDropdownEdit}
                    className="inline-flex items-center px-4 py-2 h-10 rounded-lg text-sm font-medium transition-colors bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
                  >
                    <span className="mr-2 flex items-center">
                      <svg className="w-4 h-4 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5l7 7M4 20l7-7 7-7a2.828 2.828 0 10-4-4L7 9 4 20z"></path>
                      </svg>
                    </span>
                    編集
                  </button>
                )}
                <button 
                  onClick={handleRefreshData}
                  disabled={actionLoading === 'refresh'}
                  className="inline-flex items-center px-4 py-2 h-10 rounded-lg text-sm font-medium transition-colors bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="mr-2 flex items-center">
                    <RefreshIcon className={`w-4 h-4 ${actionLoading === 'refresh' ? 'animate-spin' : ''}`} />
                  </span>
                  {actionLoading === 'refresh' ? '更新中...' : 'データ更新'}
                </button>
                <button 
                  onClick={handleOpenInThreads}
                  disabled={actionLoading === 'threads'}
                  className="inline-flex items-center px-4 py-2 h-10 rounded-lg text-sm font-medium transition-colors bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="mr-2 flex items-center"><ArrowTopRightOnSquareIcon className="w-4 h-4" /></span>
                  {actionLoading === 'threads' ? '取得中...' : 'Threadsで開く'}
                </button>
              </div>
            ) : (!isAccountDetailView && activeTab === 'users') ? (
              <div className="flex items-center space-x-3 h-20">
                <button 
                  className="inline-flex items-center px-3 py-1.5 rounded-md text-sm font-medium bg-gray-100 text-gray-800 hover:bg-gray-200"
                >
                  <span className="mr-1 flex items-center">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                    </svg>
                  </span>
                  {dashboardData?.userStats?.totalUsers ?? 0}名
                </button>
              </div>
            ) : null
          }
        />
        
        {/* ダッシュボードタブ専用のリロードボタン */}
        {activeTab === 'dashboard' && !isAccountDetailView && (
          <div className="absolute top-6 right-6 z-10">
            <button
              onClick={() => fetchDashboardData()}
              disabled={loading}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-600 hover:text-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title={loading ? '更新中...' : 'データ更新'}
            >
              <svg 
                className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`}
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" 
                />
              </svg>
            </button>
          </div>
        )}
        
        <div className="flex-1 overflow-y-auto p-8">

          {/* ダッシュボードタブ */}
          {activeTab === 'dashboard' && (
            <>
              {/* 上部メトリクス（カード表示） */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-8">
                <MetricCard
                  title="総ユーザー数"
                  value={dashboardData?.userStats?.totalUsers || 0}
                  subtitle={`有料 ${dashboardData?.userStats?.paidUsers || 0}名`}
                  icon={Users}
                  iconColor="text-blue-600"
                />

                <MetricCard
                  title="トライアル"
                  value={dashboardData?.userStats?.trialUsers || 0}
                  subtitle="お試し中"
                  icon={Clock}
                  iconColor="text-yellow-600"
                />

                <MetricCard
                  title="アカウント"
                  value={dashboardData?.profileStats?.totalProfiles || 0}
                  subtitle={`公開 ${dashboardData?.profileStats?.publicProfiles || 0}件`}
                  icon={UserCheck}
                  iconColor="text-green-600"
                />

                <MetricCard
                  title="今週の新規ユーザー"
                  value={dashboardData?.userStats?.weeklyNewUsers || 0}
                  subtitle="新規登録"
                  icon={User}
                  iconColor="text-purple-600"
                />

                <MetricCard
                  title="今週の収集"
                  value={dashboardData?.profileStats?.weeklyCollections || 0}
                  subtitle={`成功率 ${dashboardData?.systemStats?.successRate || 0}%`}
                  icon={Database}
                  iconColor="text-indigo-600"
                />

                <MetricCard
                  title="本日の活動"
                  value={dashboardData?.quickStats?.todayCollections || 0}
                  subtitle="データ収集"
                  icon={Play}
                  iconColor="text-orange-600"
                />
              </div>

              {/* メインコンテンツグリッド - 2列レイアウト */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* 上段左 - 最近の収集ジョブ */}
                <div className="rounded-lg border bg-white shadow-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">最近の収集ジョブ</h2>
                  <div className="space-y-4">
                    {loading ? (
                      <div className="text-center py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
                        <p className="text-gray-500 mt-2">読み込み中...</p>
                      </div>
                    ) : dashboardData?.recentJobs && dashboardData.recentJobs.length > 0 ? (
                      dashboardData.recentJobs.slice(0, 3).map((job) => {
                        const getStatusIcon = (status: string) => {
                          switch (status) {
                            case 'COMPLETED':
                              return <UserIcon className="w-5 h-5 text-green-500" />;
                            case 'RUNNING':
                              return <div className="w-5 h-5 rounded-full bg-blue-500 animate-pulse"></div>;
                            case 'FAILED':
                              return <div className="w-5 h-5 rounded-full bg-red-500"></div>;
                            default:
                              return <ClockIcon className="w-5 h-5 text-gray-500" />;
                          }
                        };

                        const getStatusColor = (status: string) => {
                          switch (status) {
                            case 'COMPLETED':
                              return 'bg-green-500';
                            case 'RUNNING':
                              return 'bg-blue-500';
                            case 'FAILED':
                              return 'bg-red-500';
                            default:
                              return 'bg-gray-500';
                          }
                        };

                        const formatTime = (timeString: string) => {
                          const date = new Date(timeString);
                          return date.toLocaleTimeString('ja-JP', { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                          });
                        };

                        const calculateProgress = (status: string, accountsCollected: number) => {
                          if (status === 'COMPLETED') return 100;
                          if (status === 'RUNNING') return Math.min(accountsCollected * 2, 90);
                          return 0;
                        };

                        const progress = calculateProgress(job.status, job.accountsCollected);

                        return (
                          <div key={job.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center space-x-3">
                              {getStatusIcon(job.status)}
                              <div>
                                <h3 className="font-medium text-gray-900">{job.keyword}</h3>
                                <p className="text-sm text-gray-600">{formatTime(job.startTime)}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-medium text-gray-900">{job.accountsCollected}件</p>
                              <div className="w-16 bg-gray-200 rounded-full h-2 mt-1">
                                <div 
                                  className={`h-2 rounded-full ${getStatusColor(job.status)}`} 
                                  style={{ width: `${progress}%` }}
                                ></div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-4 text-gray-500">
                        最近の収集ジョブがありません
                      </div>
                    )}
                  </div>
                </div>

                {/* 上段右 - 新規ユーザー */}
                <div className="rounded-lg border bg-white shadow-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">新規ユーザー</h2>
                  <div className="space-y-4">
                    {loading ? (
                      <div className="text-center py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
                        <p className="text-gray-500 mt-2">読み込み中...</p>
                      </div>
                    ) : dashboardData?.newUsers && dashboardData.newUsers.length > 0 ? (
                      dashboardData.newUsers.slice(0, 3).map((user) => {
                        const getInitial = (username: string) => {
                          return username.charAt(0).toUpperCase();
                        };

                        const getAvatarColor = (username: string) => {
                          const colors = ['bg-blue-500', 'bg-pink-500', 'bg-green-500', 'bg-purple-500', 'bg-yellow-500'];
                          const index = username.charCodeAt(0) % colors.length;
                          return colors[index];
                        };

                        const formatTimeAgo = (createdAt: string) => {
                          const now = new Date();
                          const created = new Date(createdAt);
                          const diffInHours = Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60));
                          
                          if (diffInHours < 1) return '1時間未満前';
                          if (diffInHours < 24) return `${diffInHours}時間前`;
                          const diffInDays = Math.floor(diffInHours / 24);
                          return `${diffInDays}日前`;
                        };

                        const getBadgeInfo = (category?: string) => {
                          if (category === 'paid') {
                            return { text: '有料', className: 'bg-green-100 text-green-800' };
                          }
                          return { text: 'お試し', className: 'bg-blue-100 text-blue-800' };
                        };

                        const badgeInfo = getBadgeInfo(user.category);

                        return (
                          <div key={user.id} className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <div className={`w-10 h-10 ${getAvatarColor(user.username)} rounded-full flex items-center justify-center text-white font-medium`}>
                                {getInitial(user.username)}
                              </div>
                              <div>
                                <h3 className="font-medium text-gray-900">{user.username}</h3>
                                <span className={`inline-block px-2 py-1 text-xs rounded-full ${badgeInfo.className}`}>
                                  {badgeInfo.text}
                                </span>
                              </div>
                            </div>
                            <p className="text-sm text-gray-600">{formatTimeAgo(user.createdAt)}</p>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-4 text-gray-500">
                        直近5日以内の新規ユーザーはいません
                      </div>
                    )}
                  </div>
                </div>

                {/* 下段左 - 人気カテゴリTOP5 */}
                <div className="rounded-lg border bg-white shadow-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">人気カテゴリTOP5</h2>
                  <div className="space-y-4">
                    {loading ? (
                      <div className="text-center py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
                        <p className="text-gray-500 mt-2">読み込み中...</p>
                      </div>
                    ) : dashboardData?.topCategories && dashboardData.topCategories.length > 0 ? (
                      dashboardData.topCategories.slice(0, 5).map((category, index) => (
                        <div key={index} className="flex items-center justify-between">
                          <span className="font-medium text-gray-900">{category.category}</span>
                          <div className="flex items-center space-x-3 flex-1 ml-4">
                            <div className="flex-1 bg-gray-200 rounded-full h-3">
                              <div 
                                className="bg-orange-500 h-3 rounded-full" 
                                style={{ width: `${category.percentage}%` }}
                              ></div>
                            </div>
                            <span className="text-sm font-medium text-gray-900 w-12 text-right">{category.count}件</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-4 text-gray-500">
                        カテゴリデータがありません
                      </div>
                    )}
                  </div>
                </div>

                {/* 下段右 - クイックアクション */}
                <div className="rounded-lg border bg-white shadow-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">クイックアクション</h2>
                  <div className="space-y-3">
                    <button onClick={handleStartDataCollection} disabled={!!actionLoading} className="w-full flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50">
                      <PlayIcon className="w-5 h-5 text-orange-600" />
                      <span className="font-medium text-gray-900">{actionLoading === 'threads' ? 'データ収集中...' : 'データ収集開始'}</span>
                    </button>

                    <button onClick={handleDownloadReport} disabled={!!actionLoading} className="w-full flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50">
                      <DownloadIcon className="w-5 h-5 text-orange-600" />
                      <span className="font-medium text-gray-900">{actionLoading === 'refresh' ? 'レポート生成中...' : 'レポートをダウンロード'}</span>
                    </button>

                    <button onClick={handleAccountBulkImport} disabled={!!actionLoading} className="w-full flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50">
                      <UploadIcon className="w-5 h-5 text-orange-600" />
                      <span className="font-medium text-gray-900">アカウント一括インポート</span>
                    </button>

                    <button onClick={handleNotifyUsers} disabled={!!actionLoading} className="w-full flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50">
                      <BellIcon className="w-5 h-5 text-orange-600" />
                      <span className="font-medium text-gray-900">ユーザーへお知らせ</span>
                    </button>

                    <button onClick={handleSystemSettings} disabled={!!actionLoading} className="w-full flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50">
                      <CogIcon className="w-5 h-5 text-gray-600" />
                      <span className="font-medium text-gray-900">システム設定</span>
                    </button>
                  </div>
                </div>
                {notifyModalOpen && (
                  <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-lg w-full max-w-md p-6">
                      <h3 className="text-lg font-semibold mb-3">ユーザーへお知らせ</h3>
                      <p className="text-sm text-gray-600 mb-4">送信する内容を入力してください。</p>
                      <textarea
                        className="w-full border rounded-md p-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                        rows={5}
                        value={notifyMessage}
                        onChange={(e) => setNotifyMessage(e.target.value)}
                        placeholder="お知らせ内容..."
                      />
                      <div className="mt-4 flex justify-end space-x-3">
                        <button
                          className="px-4 py-2 rounded-md border text-gray-700 hover:bg-gray-50"
                          onClick={() => { if (!notifySaving) { setNotifyModalOpen(false); setNotifyMessage(''); } }}
                          disabled={notifySaving}
                        >
                          キャンセル
                        </button>
                        <button
                          className="px-4 py-2 rounded-md bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50"
                          onClick={handleSendNotification}
                          disabled={notifySaving || !notifyMessage.trim()}
                        >
                          {notifySaving ? '送信中...' : '送信'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}



          {/* 他のタブ */}
          {activeTab === 'data' && <DataCollectionTab />}
          {activeTab === 'accounts' && (
            <AccountManagementTab 
              ref={accountManagementRef}
              onAccountDetailView={(isDetailView: boolean, title?: string, account?: any) => {
                setIsAccountDetailView(isDetailView);
                setAccountDetailTitle(title || '');
                setSelectedAccount(account || null);
                // 編集状態の初期化
                if (account) {
                  setEditingStatus(account.status || 'PUBLISHED');
                  setEditingPriority(account.priority || 'medium');
                }
              }}
              isEditingTags={isEditingTags}
            />
          )}
          {activeTab === 'users' && <UserManagementTab />}
          {activeTab === 'settings' && <SettingsTab />}
        </div>
      </div>

      {/* データ同期モーダル */}
      <AccountSyncModal
        isOpen={syncModalOpen}
        onClose={handleCloseSyncModal}
        onConfirm={handleSyncAccounts}
        isSyncing={isSyncing}
      />

      {/* アカウント追加モーダル */}
      <AccountAddModal
        isOpen={addModalOpen}
        onClose={handleCloseAddModal}
        onStart={(usernames, mode) => {
          (async () => {
            try {
              const isManual = mode === 'manual';
              const resp = await importAccounts({ mode: 'manual', usernames, defaultStatus: 'PUBLISHED' });
              if (!resp.success) {
                alert(resp.error || 'アカウントの追加に失敗しました');
                return;
              }
              const d = resp.data!;
              alert(`追加完了: ${d.created}件, 重複: ${d.duplicates}件`);

              // 追加直後にスクレイピングを開始（作成IDを対象に限定）
              if (d.createdAccountIds && d.createdAccountIds.length > 0) {
                try {
                  const result = await runCSVAccountsScraping({ selectedAccounts: d.createdAccountIds });
                  alert(`スクレイピング開始: 対象 ${result.accountsCount}件`);
                } catch (err) {
                  console.error('スクレイピング起動エラー', err);
                  alert('スクレイピングの起動に失敗しました');
                }
              } else {
                // 作成IDが取得できない場合は未スクレイプ（followers=0）対象で起動
                try {
                  const result = await runCSVAccountsScraping();
                  alert(`スクレイピング開始: 対象 ${result.accountsCount}件（未スクレイプ対象）`);
                } catch (err) {
                  console.error('スクレイピング起動エラー', err);
                  alert('スクレイピングの起動に失敗しました');
                }
              }
            } catch (e) {
              console.error('アカウント一括追加エラー', e);
              alert('アカウントの追加処理でエラーが発生しました');
            }
          })();
        }}
      />
    </div>
  );
};

export default AdminDashboard;