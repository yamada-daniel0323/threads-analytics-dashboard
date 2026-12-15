import React, { useState, useEffect } from 'react';
import { CheckCircle, RefreshCw, Search, Clock } from 'lucide-react';
import {
  getCollectionStats,
  getKeywords,
  createKeyword,
  updateKeyword,
  deleteKeyword,
  executeKeyword,
  getCollectionHistory,
  getCollectionStatus,
  getScrapingStatus,
  stopScrapingJob,
  updateKeywordById,
  runKeywordNow,
  stopKeywordRun,
  deleteKeywordById
} from '../../../lib/services/adminApi';
import CollectionHistoryDetail from './CollectionHistoryDetail';
import CollectionHistoryTab from './CollectionHistoryTab';
import MetricCard from '../../ui/MetricCard';
import CSVBulkImport from './CSVBulkImport';

interface KeywordData {
  id: number;
  keyword: string;
  isActive: boolean;
  status: 'waiting' | 'running';
  lastExecution?: string;
  recentCount: number;
  totalCount: number;
  schedule: 'daily' | 'weekly' | 'monthly' | 'manual';
  priority: 'high' | 'normal' | 'low';
  createdAt: string;
  updatedAt: string;
}

interface CollectionStats {
  overview: {
    totalAccountsCollected: number;
    totalJobsExecuted: number;
    successfulJobs: number;
    failedJobs: number;
    activeKeywords: number;
    todayNewAccounts: number;
    runningJobs: number;
    avgCollectionTime: number;
    successRate: number;
  };
  dailyStats: Array<{
    date: string;
    newAccounts: number;
    totalCollections: number;
    successfulJobs: number;
    failedJobs: number;
  }>;
  keywordStats: Array<{
    keywordId: number;
    keyword: string;
    totalCollections: number;
    recentCollections: number;
    successRate: number;
    avgAccountsPerRun: number;
    lastExecution: string;
  }>;
}

interface CollectionHistoryItem {
  id: string;
  jobId: string;
  keywordId: number;
  keyword: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'stopped';
  startTime: string;
  endTime: string;
  duration: number;
  accountsCollected: number;
  errorMessage?: string;
  executionType: 'scheduled' | 'manual' | 'immediate';
  priority: 'high' | 'normal' | 'low';
}

// 日時フォーマット関数
const formatDateTime = (dateString: string): string => {
  if (!dateString) return '-';
  try {
    const date = new Date(dateString);
    return date.toLocaleString('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '-';
  }
};

// 次回実行時間を計算する関数
const getNextExecutionTime = (): string => {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(3, 0, 0, 0); // 午前3時に設定
  
  return tomorrow.toLocaleTimeString('ja-JP', {
    hour: '2-digit',
    minute: '2-digit'
  });
};

// 次回実行までの時間を計算する関数
const getNextExecutionSubtitle = (): string => {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(3, 0, 0, 0); // 午前3時に設定
  
  const diffMs = tomorrow.getTime() - now.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  
  if (diffHours > 0) {
    return `AM (${diffHours}時間${diffMinutes > 0 ? diffMinutes + '分' : ''}後)`;
  } else {
    return `AM (${diffMinutes}分後)`;
  }
};

const DataCollectionTab: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'keywords' | 'accounts' | 'history'>('keywords');
  const [newKeyword, setNewKeyword] = useState('');
  const [keywords, setKeywords] = useState<KeywordData[]>([]);
  const [stats, setStats] = useState<CollectionStats | null>(null);
  const [history, setHistory] = useState<CollectionHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runningJobs, setRunningJobs] = useState<Map<number, string>>(new Map()); // keywordId -> jobId
  const [scrapingStatuses, setScrapingStatuses] = useState<Map<number, any>>(new Map()); // keywordId -> status
  const [defaultSchedule, setDefaultSchedule] = useState<'daily' | 'weekly' | 'monthly' | 'manual'>('manual');
  
  // 実行中キーワードのローディング状態を管理
  const [executingKeywords, setExecutingKeywords] = useState<Set<number>>(new Set());
  
  // CSV一括インポート用の状態
  const [csvUploadLoading, setCsvUploadLoading] = useState(false);
  const [csvUploadResult, setCsvUploadResult] = useState<{
    success: number;
    failed: number;
    total: number;
    errors?: Array<{ row: number; username: string; error: string }>;
  } | null>(null);
  
  // 収集履歴フィルター
  const [historyFilters, setHistoryFilters] = useState({
    status: '',
    executionType: '',
    priority: '',
    keywordId: '',
    startDate: '',
    endDate: ''
  });

  // 収集履歴ページネーション
  const [historyPagination, setHistoryPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 20
  });

  // 詳細表示用state
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<CollectionHistoryItem | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  // 編集モーダル用state
  const [editingKeyword, setEditingKeyword] = useState<KeywordData | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    keyword: '',
    schedule: 'daily' as 'daily' | 'weekly' | 'monthly' | 'manual',
    priority: 'normal' as 'high' | 'normal' | 'low'
  });

  // 設定タブに保存されたデフォルトスケジュールを読み込む
  useEffect(() => {
    try {
      const raw = localStorage.getItem('admin_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.defaultSchedule) {
          setDefaultSchedule(parsed.defaultSchedule);
        }
      }
    } catch (_) {
      // noop
    }
  }, []);

  // 初期データ読み込み
  useEffect(() => {
    loadInitialData();
  }, []);

  // 定期的にステータスを更新
  useEffect(() => {
    const interval = setInterval(() => {
      loadStats();
      loadKeywords();
      checkRunningJobs();
    }, 30000); // 30秒ごと

    return () => clearInterval(interval);
  }, []);

  // 実行中ジョブの状態監視
  useEffect(() => {
    if (runningJobs.size > 0) {
      const interval = setInterval(() => {
        checkRunningJobs();
      }, 10000); // 10秒ごと

      return () => clearInterval(interval);
    }
  }, [runningJobs]);

  const loadInitialData = async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        loadStats(),
        loadKeywords(),
        loadHistory()
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : '初期データの読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const statsData = await getCollectionStats('7d');
      setStats(statsData);
    } catch (err) {
      console.error('統計データの取得に失敗:', err);
    }
  };

  const loadKeywords = async () => {
    try {
      const { keywords: keywordsData } = await getKeywords({
        page: 1,
        limit: 100,
        sortBy: 'updatedAt',
        sortOrder: 'desc'
      });
      setKeywords(keywordsData || []);
    } catch (err) {
      console.error('キーワードの取得に失敗:', err);
      setKeywords([]); // エラー時は空配列を設定
    }
  };

  const loadHistory = async (page: number = historyPagination.currentPage) => {
    try {
      const params: any = {
        page: page,
        limit: historyPagination.limit,
        sortBy: 'startTime',
        sortOrder: 'desc'
      };

      // フィルターを適用
      if (historyFilters.status) params.status = historyFilters.status;
      if (historyFilters.keywordId) params.keywordId = parseInt(historyFilters.keywordId);
      if (historyFilters.startDate) params.startDate = historyFilters.startDate;
      if (historyFilters.endDate) params.endDate = historyFilters.endDate;

      const historyData = await getCollectionHistory(params);
      setHistory(historyData.items || []);
      
      // ページネーション情報を更新
      setHistoryPagination(prev => ({
        ...prev,
        currentPage: page,
        totalPages: historyData.pagination?.totalPages || 1,
        totalItems: historyData.pagination?.total || 0
      }));
    } catch (err) {
      console.error('履歴の取得に失敗:', err);
      setHistory([]);
    }
  };

  const handleAddKeyword = async () => {
    if (!newKeyword.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const newKeywordData = await createKeyword({
        keyword: newKeyword.trim(),
        schedule: defaultSchedule,
        priority: 'normal',
        // defaultScheduleがmanualの場合はOFFで追加、それ以外はONで追加
        isActive: defaultSchedule !== 'manual'
      });
      
      setKeywords(prev => [newKeywordData, ...prev]);
      setNewKeyword('');
      await loadStats(); // 統計を更新
    } catch (err) {
      setError(err instanceof Error ? err.message : 'キーワードの追加に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const toggleKeyword = async (id: number) => {
    const keyword = keywords.find(k => k.id === id);
    if (!keyword) return;

    try {
      const updatedKeyword = await updateKeyword(id, {
        isActive: !keyword.isActive
      });
      
      setKeywords(prev => prev.map(k => 
        k.id === id ? updatedKeyword : k
      ));
      await loadStats(); // 統計を更新
    } catch (err) {
      setError(err instanceof Error ? err.message : 'キーワードの更新に失敗しました');
    }
  };

  const executeNow = async (id: number) => {
    const keyword = keywords.find(k => k.id === id);
    if (!keyword) return;

    try {
      const result = await executeKeyword(id, 'high');
      
      // キーワードのステータスを更新
      setKeywords(prev => prev.map(k => 
        k.id === id ? { ...k, status: 'running' } : k
      ));
      
      // 実行中ジョブを追跡
      setRunningJobs(prev => new Map(prev.set(id, result.jobId)));
      
      // 成功メッセージを表示（オプション）
      console.log(`キーワード "${keyword.keyword}" の実行を開始しました。ジョブID: ${result.jobId}`);
      
      await loadStats(); // 統計を更新
    } catch (err) {
      setError(err instanceof Error ? err.message : 'キーワードの実行に失敗しました');
    }
  };

  const updateSchedule = async (id: number, schedule: 'daily' | 'weekly' | 'monthly' | 'manual') => {
    try {
      const updatedKeyword = await updateKeyword(id, { schedule });
      
      setKeywords(prev => prev.map(k => 
        k.id === id ? updatedKeyword : k
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'スケジュールの更新に失敗しました');
    }
  };

  const handleDeleteKeyword = async (id: number) => {
    if (!confirm('このキーワードを削除しますか？')) return;

    try {
      await deleteKeyword(id);
      setKeywords(prev => prev.filter(k => k.id !== id));
      await loadStats(); // 統計を更新
    } catch (err) {
      setError(err instanceof Error ? err.message : 'キーワードの削除に失敗しました');
    }
  };



  // CSV一括インポート（アカウント）のアップロード関数
  const handleCSVUpload = async (file: File) => {
    setCsvUploadLoading(true);
    setError(null);
    setCsvUploadResult(null);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('/api/upload/csv', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'アップロードに失敗しました');
      }
      
      const result = await response.json();
      setCsvUploadResult(result);
      
      // アップロード成功後、統計データを再読み込み
      await loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV一括インポートに失敗しました');
    } finally {
      setCsvUploadLoading(false);
    }
  };

  // 実行中ジョブの状態をチェック
  const checkRunningJobs = async () => {
    if (runningJobs.size === 0) return;

    const statusPromises = Array.from(runningJobs.entries()).map(async ([keywordId, jobId]) => {
      try {
        const status = await getScrapingStatus({ keywordId });
        return { keywordId, status };
      } catch (error) {
        console.error(`Failed to check status for keyword ${keywordId}:`, error);
        return { keywordId, status: null };
      }
    });

    const results = await Promise.all(statusPromises);
    
    results.forEach(({ keywordId, status }) => {
      if (status) {
        setScrapingStatuses(prev => new Map(prev.set(keywordId, status)));
        
        // ジョブが完了または失敗した場合、実行中リストから削除
        if (status.jobStatus && 
            (status.jobStatus.status === 'SUCCEEDED' || 
             status.jobStatus.status === 'FAILED' || 
             status.jobStatus.status === 'ABORTED')) {
          setRunningJobs(prev => {
            const newMap = new Map(prev);
            newMap.delete(keywordId);
            return newMap;
          });
          
          // キーワードのステータスを更新
          setKeywords(prev => prev.map(k => 
            k.id === keywordId ? {
              ...k,
              status: status.jobStatus.status === 'SUCCEEDED' ? 'waiting' : 'waiting',
              recentCount: status.keyword?.recentCount || k.recentCount,
              totalCount: status.keyword?.totalCount || k.totalCount,
              lastExecution: status.keyword?.lastExecutedAt || k.lastExecution
            } : k
          ));
        }
      }
    });
  };

  // スクレイピングジョブを停止
  const handleStopJob = async (keywordId: number) => {
    try {
      await stopScrapingJob({ keywordId });
      
      // 実行中リストから削除
      setRunningJobs(prev => {
        const newMap = new Map(prev);
        newMap.delete(keywordId);
        return newMap;
      });
      
      // キーワードのステータスを更新
      setKeywords(prev => prev.map(k => 
        k.id === keywordId ? { ...k, status: 'waiting' } : k
      ));
      
      console.log(`キーワード ${keywordId} のジョブを停止しました`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ジョブの停止に失敗しました');
    }
  };

  const formatSchedule = (schedule: string) => {
    const scheduleMap = {
      daily: '毎日',
      weekly: '毎週',
      monthly: '毎月',
      manual: '手動'
    };
    return scheduleMap[schedule as keyof typeof scheduleMap] || schedule;
  };

  // 新しいインタラクション機能

  // スイッチON/OFF切替
  const handleToggleKeyword = async (id: number) => {
    const keyword = keywords.find(k => k.id === id);
    if (!keyword) return;

    try {
      // ON/OFFの意図を取得
      const turningOn = !keyword.isActive;
      const payload: any = {};
      if (turningOn) {
        // ONの場合: スケジュールがmanualなら自動スケジュールへ変更
        // defaultScheduleがmanualの場合はデフォルトの自動頻度として'daily'を採用
        if (keyword.schedule === 'manual') {
          payload.schedule = defaultSchedule !== 'manual' ? defaultSchedule : 'daily';
        }
        payload.isActive = true;
        // ユーザー要望: ON時はステータスを待機中に設定
        payload.status = 'waiting';
      } else {
        // OFFの場合: スケジュールをmanualにして自動実行を停止
        payload.schedule = 'manual';
        payload.isActive = false;
        // ユーザー要望: OFF時もステータスを待機中にしてUIバッジが「無効」になるよう同期
        payload.status = 'waiting';
      }
      const updatedKeyword = await updateKeywordById(id, payload);

      setKeywords(prev => prev.map(k => 
        k.id === id ? updatedKeyword : k
      ));
      await loadStats(); // 統計を更新
    } catch (err) {
      setError(err instanceof Error ? err.message : 'キーワードの更新に失敗しました');
    }
  };

  // ドロップダウン変更（実行頻度）
  const handleScheduleChange = async (id: number, schedule: 'daily' | 'weekly' | 'monthly' | 'manual') => {
    try {
      // スケジュール変更に連動してisActiveを同期
      // manualに変更したら無効化（isActive=false）、自動スケジュールにしたら有効化（isActive=true）
      const payload: any = { schedule };
      if (schedule === 'manual' && keywords.find(k => k.id === id)?.isActive) {
        payload.isActive = false;
      } else if (schedule !== 'manual' && !keywords.find(k => k.id === id)?.isActive) {
        payload.isActive = true;
      }
      const updatedKeyword = await updateKeywordById(id, payload);
      
      setKeywords(prev => prev.map(k => 
        k.id === id ? updatedKeyword : k
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'スケジュールの更新に失敗しました');
    }
  };

  // 今すぐ実行ボタン
  const handleRunNow = async (id: number) => {
    const keyword = keywords.find(k => k.id === id);
    if (!keyword) return;

    // 重複実行防止チェック
    if (executingKeywords.has(id)) {
      console.log(`キーワード "${keyword.keyword}" は既に実行中です`);
      return;
    }

    try {
      // 実行開始時に即座にローディング状態を設定
      setExecutingKeywords(prev => new Set(prev).add(id));
      
      // キーワードのステータスを即座に更新（UI反映）
      setKeywords(prev => prev.map(k => 
        k.id === id ? { ...k, status: 'running' } : k
      ));

      const result = await runKeywordNow(id);
      
      console.log(`キーワード "${keyword.keyword}" の実行を開始しました`);
      await loadStats(); // 統計を更新
    } catch (err) {
      // エラー時はステータスを元に戻す
      setKeywords(prev => prev.map(k => 
        k.id === id ? { ...k, status: 'waiting' } : k
      ));
      
      // 409エラー（既に実行中）の場合は特別なメッセージを表示
      if (err instanceof Error && err.message.includes('既に実行中')) {
        setError(`キーワード "${keyword.keyword}" は既に実行中です。しばらくお待ちください。`);
      } else {
        setError(err instanceof Error ? err.message : 'キーワードの実行に失敗しました');
      }
    } finally {
      // 実行完了時にローディング状態を解除（少し遅延させて確実に解除）
      setTimeout(() => {
        setExecutingKeywords(prev => {
          const newSet = new Set(prev);
          newSet.delete(id);
          return newSet;
        });
      }, 1000); // 1秒後に解除
    }
  };

  // 実行停止ボタン
  const handleStopRun = async (id: number) => {
    try {
      const result = await stopKeywordRun(id);
      
      // キーワードのステータスを更新
      setKeywords(prev => prev.map(k => 
        k.id === id ? { ...k, status: 'waiting' } : k
      ));
      
      console.log(`キーワードの実行を停止しました`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'キーワードの停止に失敗しました');
    }
  };

  // 編集モーダルを開く
  const handleEditKeyword = (keyword: KeywordData) => {
    setEditingKeyword(keyword);
    setEditForm({
      keyword: keyword.keyword,
      schedule: keyword.schedule,
      priority: keyword.priority
    });
    setShowEditModal(true);
  };

  // 編集モーダルを閉じる
  const handleCloseEditModal = () => {
    setEditingKeyword(null);
    setShowEditModal(false);
    setEditForm({
      keyword: '',
      schedule: 'daily',
      priority: 'normal'
    });
  };

  // 編集を保存
  const handleSaveEdit = async () => {
    if (!editingKeyword) return;

    try {
      const updatedKeyword = await updateKeywordById(editingKeyword.id, {
        keyword: editForm.keyword.trim(),
        schedule: editForm.schedule,
        priority: editForm.priority
      });
      
      setKeywords(prev => prev.map(k => 
        k.id === editingKeyword.id ? updatedKeyword : k
      ));
      
      handleCloseEditModal();
      await loadStats(); // 統計を更新
    } catch (err) {
      setError(err instanceof Error ? err.message : 'キーワードの更新に失敗しました');
    }
  };

  // 削除
  const handleDeleteKeywordNew = async (id: number) => {
    const keyword = keywords.find(k => k.id === id);
    if (!keyword) return;

    if (!confirm(`キーワード "${keyword.keyword}" を削除しますか？`)) return;

    try {
      await deleteKeywordById(id);
      setKeywords(prev => prev.filter(k => k.id !== id));
      await loadStats(); // 統計を更新
    } catch (err) {
      setError(err instanceof Error ? err.message : 'キーワードの削除に失敗しました');
    }
  };

  // 次回実行日時を計算
  const calculateNextRun = (lastExecution: string | undefined, schedule: string): string => {
    if (!lastExecution) return '-';
    
    try {
      const lastRun = new Date(lastExecution);
      const nextRun = new Date(lastRun);
      
      switch (schedule) {
        case 'daily':
          nextRun.setDate(nextRun.getDate() + 1);
          break;
        case 'weekly':
          nextRun.setDate(nextRun.getDate() + 7);
          break;
        case 'monthly':
          nextRun.setMonth(nextRun.getMonth() + 1);
          break;
        default:
          return '-';
      }
      
      return formatDateTime(nextRun.toISOString());
    } catch {
      return '-';
    }
  };

  return (
    <div className="space-y-6">
      {/* エラー表示 */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
            <div className="ml-auto pl-3">
              <button
                onClick={() => setError(null)}
                className="inline-flex text-red-400 hover:text-red-600"
              >
                <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 上部メトリックカード */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="本日の収集"
          value={loading ? '...' : (stats?.overview?.todayNewAccounts || 0).toLocaleString()}
          subtitle="新規アカウント"
          icon={CheckCircle}
          iconColor="text-green-500"
        />
        
        <MetricCard
          title="実行中"
          value={loading ? '...' : (stats?.overview?.runningJobs || 0).toString()}
          subtitle="タスク処理中"
          icon={RefreshCw}
          iconColor="text-orange-500"
        />
        
        <MetricCard
          title="有効キーワード"
          value={loading ? '...' : (stats?.overview?.activeKeywords || 0).toString()}
          subtitle="アクティブ"
          icon={Search}
          iconColor="text-blue-500"
        />
        
        <MetricCard
          title="次回実行"
          value={loading ? '...' : getNextExecutionTime()}
          subtitle={loading ? '' : getNextExecutionSubtitle()}
          icon={Clock}
          iconColor="text-purple-500"
        />
      </div>

      {/* タブメニュー */}
      <div className="bg-white rounded-2xl shadow">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            <button
              onClick={() => setActiveTab('keywords')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'keywords'
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              キーワード管理
            </button>
            <button
              onClick={() => setActiveTab('accounts')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'accounts'
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              CSV一括インポート
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'history'
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              収集履歴
            </button>
          </nav>
        </div>

        <div className="p-6">
          {/* キーワード管理タブ */}
          {activeTab === 'keywords' && (
            <div className="space-y-6 pt-6">
              {/* 新規キーワード追加 */}
              <div className="flex gap-4">
                <input
                  type="text"
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  placeholder="新しいキーワードを入力..."
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  onKeyPress={(e) => e.key === 'Enter' && handleAddKeyword()}
                  disabled={loading}
                />
                <button
                  onClick={handleAddKeyword}
                  disabled={loading || !newKeyword.trim()}
                  className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? '追加中...' : '追加'}
                </button>
              </div>

              {/* キーワード一覧 */}
              <div className="space-y-4">
                {loading && (!keywords || keywords.length === 0) ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                    <p className="mt-2 text-gray-500">読み込み中...</p>
                  </div>
                ) : (!keywords || keywords.length === 0) ? (
                  <div className="text-center py-8 text-gray-500">
                    キーワードが登録されていません
                  </div>
                ) : (
                  <>
                    {keywords.map((keyword) => (
                      <div key={keyword.id} className="rounded-lg border bg-white shadow-sm p-4">
                        <div className="flex items-center gap-4">
                          {/* 左端: ON/OFFスイッチ（単体・中央揃え） */}
                          <div className="flex items-center justify-center pt-1">
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={keyword.isActive}
                                onChange={() => handleToggleKeyword(keyword.id)}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-orange-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-orange-500"></div>
                            </label>
                          </div>

                          {/* 中央: 情報表示 */}
                          <div className="flex-1 flex flex-col gap-1 leading-tight">
                            {/* 1行目: キーワード名 + ステータスバッジ */}
                            <div className="flex items-center gap-3">
                              <h3 className="text-base font-semibold text-gray-900">{keyword.keyword}</h3>
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                keyword.status === 'running'
                                  ? 'bg-orange-100 text-orange-800'
                                  : keyword.isActive
                                  ? 'bg-gray-100 text-gray-800'
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {keyword.status === 'running' ? '実行中' : keyword.isActive ? '待機中' : '無効'}
                              </span>
                            </div>

                            {/* 2行目: 最終実行日時 */}
                            <div className="text-sm text-gray-600 leading-tight">
                              最終実行日時: {keyword.lastExecution 
                                ? new Date(keyword.lastExecution).toLocaleString('ja-JP', {
                                    year: 'numeric',
                                    month: '2-digit',
                                    day: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })
                                : '未実行'
                              }
                            </div>

                            {/* 3行目: 取得件数と累計件数 */}
                            <div className="flex items-center gap-4 text-sm text-gray-600 leading-tight">
                              <span>取得件数: <span className="font-medium text-gray-900">{keyword.recentCount}件</span></span>
                              <span>累計件数: <span className="font-medium text-gray-900">{keyword.totalCount}件</span></span>
                            </div>

                            {/* 4行目: 次回実行日時 */}
                            <div className="text-sm text-gray-600 leading-tight">
                              次回実行日時: 
                              <button className="ml-1 text-blue-600 hover:text-blue-800 hover:underline">
                                {(() => {
                                  const now = new Date();
                                  const nextRun = new Date(now);
                                  
                                  switch (keyword.schedule) {
                                    case 'daily':
                                      nextRun.setDate(now.getDate() + 1);
                                      nextRun.setHours(3, 0, 0, 0);
                                      break;
                                    case 'weekly':
                                      nextRun.setDate(now.getDate() + 7);
                                      nextRun.setHours(3, 0, 0, 0);
                                      break;
                                    case 'monthly':
                                      nextRun.setMonth(now.getMonth() + 1);
                                      nextRun.setHours(3, 0, 0, 0);
                                      break;
                                    default:
                                      return '手動実行';
                                  }
                                  
                                  return nextRun.toLocaleString('ja-JP', {
                                    year: 'numeric',
                                    month: '2-digit',
                                    day: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  });
                                })()}
                              </button>
                            </div>

                            {/* 実行中の進行状況表示 */}
                            {runningJobs.has(keyword.id) && (
                              <div className="bg-orange-50 border border-orange-200 rounded-lg p-2 mt-1">
                                <div className="flex items-center gap-2">
                                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-orange-500"></div>
                                  <span className="text-xs text-orange-800">
                                    {(() => {
                                      const status = scrapingStatuses.get(keyword.id);
                                      if (status?.jobStatus) {
                                        const progress = status.jobStatus.stats?.requestsFinished || 0;
                                        const total = status.jobStatus.stats?.requestsTotal || 0;
                                        return (
                                          <span>
                                            進行状況: {progress}/{total} 
                                            {total > 0 && ` (${Math.round((progress / total) * 100)}%)`}
                                          </span>
                                        );
                                      }
                                      return <span>スクレイピング状態を確認中...</span>;
                                    })()}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* 右端: 操作ボタン（横並び・中央揃え） */}
                          <div className="flex flex-row items-center justify-center gap-2">
                            {/* ドロップダウン（頻度） */}
                            <select
                              value={keyword.schedule}
                              onChange={(e) => handleScheduleChange(keyword.id, e.target.value as any)}
                              className="h-9 px-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                            >
                              <option value="daily">毎日</option>
                              <option value="weekly">毎週</option>
                              <option value="monthly">毎月</option>
                              <option value="manual">手動</option>
                            </select>

                            {/* 今すぐ実行ボタン（緑 or 停止ボタン） */}
                            {runningJobs.has(keyword.id) ? (
                              <button
                                onClick={() => handleStopRun(keyword.id)}
                                className="h-9 px-3 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors whitespace-nowrap"
                              >
                                停止
                              </button>
                            ) : (
                              <button
                                onClick={() => handleRunNow(keyword.id)}
                                disabled={keyword.status === 'running' || executingKeywords.has(keyword.id)}
                                className="h-9 px-3 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                              >
                                {executingKeywords.has(keyword.id) ? '実行中...' : '今すぐ実行'}
                              </button>
                            )}

                            {/* 3点メニュー（右端に配置） */}
                            <div className="relative">
                              <button
                                onClick={() => {
                                  const menu = document.getElementById(`dropdown-${keyword.id}`);
                                  if (menu) menu.classList.toggle('hidden');
                                }}
                                id={`menu-${keyword.id}`}
                                className="h-9 w-9 flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
                              >
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                  <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                                </svg>
                              </button>
                              
                              <div
                                id={`dropdown-${keyword.id}`}
                                className="hidden absolute right-0 z-10 mt-1 w-28 origin-top-right rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none"
                              >
                                <div className="py-1">
                                  <button
                                    onClick={() => {
                                      document.getElementById(`dropdown-${keyword.id}`)?.classList.add('hidden');
                                      handleEditKeyword(keyword);
                                    }}
                                    className="block w-full px-3 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-100"
                                  >
                                    編集
                                  </button>
                                  <button
                                    onClick={() => {
                                      document.getElementById(`dropdown-${keyword.id}`)?.classList.add('hidden');
                                      handleDeleteKeywordNew(keyword.id);
                                    }}
                                    className="block w-full px-3 py-1.5 text-left text-sm text-red-600 hover:bg-gray-100"
                                  >
                                    削除
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    {/* ▼ 謄め塊追加 ▼ */}
                    <div className="mt-6 space-y-4">
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="flex items-start gap-3">
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-circle-alert w-5 h-5 text-blue-500 mt-0.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line></svg>
                          <div className="text-sm">
                            <p className="font-medium text-slate-900 mb-2">スケジュール実行について</p>
                            <ul className="space-y-1 text-slate-700">
                              <li>• 実行時間は<span className="font-semibold">毎日午前3時固定</span>です</li>
                              <li>• 「毎日」: 毎日午前3時に実行</li>
                              <li>• 「毎週」: 毎週月曜日の午前3時に実行</li>
                              <li>• 「手動のみ」: スケジュール実行の対象外</li>
                              <li>• 有効化（トグルON）されたキーワードのみ実行されます</li>
                            </ul>
                          </div>
                        </div>
                      </div>
                      <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                        <div className="flex items-start gap-3">
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-search w-5 h-5 text-orange-500 mt-0.5"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
                          <div className="text-sm">
                            <p className="font-medium text-slate-900 mb-2">基準値について</p>
                            <ul className="space-y-1 text-slate-700">
                              <li>• フォロワー数: 100人以上</li>
                              <li>• 最終投稿: 90日以内</li>
                              <li>• プロフィール: 取得成功</li>
                              <li className="text-orange-600 font-medium">※基準未達でも手動で選択可能です</li>
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* ▲ 謄め塊ここまで ▲ */}
                  </>
                )}
              </div>
            </div>
          )}

          {/* CSV一括インポート（アカウント）タブ */}
          {activeTab === 'accounts' && (
            <div className="pt-6">
              <CSVBulkImport
                onUpload={handleCSVUpload}
                loading={csvUploadLoading}
                result={csvUploadResult}
                error={error}
                onScrapingStart={() => {
                  setError(null);
                }}
                onScrapingComplete={(result) => {
                  // スクレイピング完了時の処理
                  console.log('スクレイピング完了:', result);
                }}
                onScrapingError={(errorMessage) => {
                  setError(errorMessage);
                }}
              />
            </div>
          )}

          {/* 収集履歴タブ */}
          {activeTab === 'history' && (
            <div className="pt-6">
              <CollectionHistoryTab 
                onDetailClick={async (jobId) => {
                  try {
                    // jobIdから対応するCollectionHistoryItemを見つける
                    // まず現在のhistory配列から検索
                    let historyItem = history.find(item => item.jobId === jobId);
                    
                    // 見つからない場合は、APIから最新のデータを取得
                    if (!historyItem) {
                      const historyData = await getCollectionHistory({
                        page: 1,
                        limit: 100 // より多くのデータを取得
                      });
                      historyItem = historyData.items.find(item => item.jobId === jobId);
                    }
                    
                    if (historyItem) {
                      setSelectedHistoryItem(historyItem);
                      setShowDetail(true);
                    } else {
                      console.error('収集履歴が見つかりません:', jobId);
                      setError('収集履歴の詳細を取得できませんでした。');
                    }
                  } catch (err) {
                    console.error('詳細表示エラー:', err);
                    setError('収集履歴の詳細を取得中にエラーが発生しました。');
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* 詳細表示モーダル */}
      {showDetail && selectedHistoryItem && (
        <CollectionHistoryDetail
          historyItem={selectedHistoryItem}
          onClose={() => {
            setShowDetail(false);
            setSelectedHistoryItem(null);
          }}
        />
      )}

      {/* 編集モーダル */}
      {showEditModal && editingKeyword && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">キーワード編集</h3>
              <button
                onClick={handleCloseEditModal}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4">
              {/* キーワード名 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  キーワード名
                </label>
                <input
                  type="text"
                  value={editForm.keyword}
                  onChange={(e) => setEditForm(prev => ({ ...prev, keyword: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  placeholder="キーワードを入力"
                />
              </div>

              {/* 実行頻度 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  実行頻度
                </label>
                <select
                  value={editForm.schedule}
                  onChange={(e) => setEditForm(prev => ({ ...prev, schedule: e.target.value as any }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                >
                  <option value="daily">毎日</option>
                  <option value="weekly">毎週</option>
                  <option value="monthly">毎月</option>
                  <option value="manual">手動</option>
                </select>
              </div>

              {/* 優先度 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  優先度
                </label>
                <select
                  value={editForm.priority}
                  onChange={(e) => setEditForm(prev => ({ ...prev, priority: e.target.value as any }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                >
                  <option value="high">高</option>
                  <option value="normal">通常</option>
                  <option value="low">低</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={handleCloseEditModal}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                キャンセル
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={!editForm.keyword.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataCollectionTab;