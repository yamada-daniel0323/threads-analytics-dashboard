import React, { useState, useEffect } from 'react';
import { getCollectionHistoryDetail } from '../../../lib/services/adminApi';

interface CollectionHistoryItem {
  id: string;
  jobId?: string;
  keywordId?: number;
  keyword: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'stopped';
  startTime: string;
  endTime?: string;
  duration?: number;
  accountsCollected: number;
  errorMessage?: string;
  executionType: 'scheduled' | 'manual' | 'immediate';
  priority: 'high' | 'normal' | 'low';
}

interface Account {
  id: string;
  username: string;
  displayName?: string;
  followers: string;
  category?: string;
  recentPosts: number;
  engagementRate: number;
  engagementSource: string;
  standardPass: boolean;
}

interface CollectionHistoryDetailProps {
  historyItem: CollectionHistoryItem;
  onClose: () => void;
}

const CollectionHistoryDetail: React.FC<CollectionHistoryDetailProps> = ({
  historyItem,
  onClose
}) => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [filterType, setFilterType] = useState<string>('all');

  const loadAccountsData = async () => {
    try {
      setLoading(true);
      setError(null);

      const detail = await getCollectionHistoryDetail(historyItem.id);

      const transformedAccounts: Account[] = detail.collectedProfiles.map((profile: any) => {
        const followersCount = parseInt(profile.followers) || 0;
        const avgLikes = typeof profile.avgLikes === 'number' ? profile.avgLikes : 0;
        
        // 新しい重み付きER率計算（データベースから取得、なければ従来の計算）
        let engagementRate = 0;
        if (profile.engagementRate && profile.engagementRate > 0) {
          // データベースに新しいER率が保存されている場合はそれを使用
          engagementRate = profile.engagementRate;
        } else if (followersCount > 0) {
          // フォールバック: 従来の計算（いいね数のみ）
          engagementRate = (avgLikes / followersCount) * 100;
        }
        
        const recentPostsCount = profile.recentPosts || 0;
        const standardPass = followersCount >= 100 && recentPostsCount > 0 && avgLikes >= 10;

        return {
          id: profile.id,
          username: profile.username,
          displayName: profile.username,
          followers: profile.followers,
          category: profile.category || '未分類',
          recentPosts: recentPostsCount,
          engagementRate: engagementRate,
          engagementSource: '最新30投稿（重み付き）',
          standardPass: standardPass
        };
      });

      setAccounts(transformedAccounts);
    } catch (err) {
      console.error('アカウントデータの取得に失敗:', err);
      setError('アカウントデータの取得に失敗しました');
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccountsData();
  }, []);

  const handleSelectAll = () => {
    const filteredAccounts = getFilteredAccounts();
    setSelectedAccounts(filteredAccounts.map(account => account.id));
  };

  const handleDeselectAll = () => {
    setSelectedAccounts([]);
  };

  const handleAccountSelect = (accountId: string) => {
    setSelectedAccounts(prev => 
      prev.includes(accountId) 
        ? prev.filter(id => id !== accountId)
        : [...prev, accountId]
    );
  };

  const getFilteredAccounts = () => {
    switch (filterType) {
      case 'passed':
        return accounts.filter(account => account.standardPass);
      case 'failed':
        return accounts.filter(account => !account.standardPass);
      default:
        return accounts;
    }
  };

  const filteredAccounts = getFilteredAccounts();
  const totalCount = filteredAccounts.length;
  
  // 統計情報の計算
  const totalAccounts = accounts.length;
  const passedAccounts = accounts.filter(account => account.standardPass).length;
  const avgEngagement = accounts.length > 0 
    ? (accounts.reduce((sum, account) => sum + account.engagementRate, 0) / accounts.length).toFixed(2)
    : '0.00';
  
  // カテゴリ別統計
  const categoryStats = accounts.reduce((stats, account) => {
    const category = account.category || '未分類';
    if (!stats[category]) {
      stats[category] = { total: 0, passed: 0 };
    }
    stats[category].total++;
    if (account.standardPass) {
      stats[category].passed++;
    }
    return stats;
  }, {} as Record<string, { total: number; passed: number }>);
  
  // フォロワー数による分布
  const followerRanges = accounts.reduce((ranges, account) => {
    const followers = parseInt(account.followers) || 0;
    if (followers < 1000) ranges.under1k++;
    else if (followers < 10000) ranges.under10k++;
    else if (followers < 100000) ranges.under100k++;
    else ranges.over100k++;
    return ranges;
  }, { under1k: 0, under10k: 0, under100k: 0, over100k: 0 });

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-7xl w-full mx-4 max-h-[90vh] flex flex-col">
        {/* ヘッダー */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-xl font-semibold text-gray-900">
            収集アカウント一覧
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* スクロール可能なコンテンツエリア */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
          {/* 上部情報ボックス */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <h3 className="text-lg font-semibold text-blue-800 mb-3">収集基準・エンゲージメント率算出</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white p-3 rounded border">
                <h4 className="font-medium text-gray-700 mb-2">収集基準</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• フォロワー数: 100人以上</li>
                  <li>• 最近の活動: 90日以内</li>
                  <li>• プロフィール: 設定済み</li>
                </ul>
              </div>
              <div className="bg-white p-3 rounded border">
                <h4 className="font-medium text-gray-700 mb-2">エンゲージメント率</h4>
                <p className="text-sm text-gray-600">
                  過去10投稿の平均いいね数 ÷ フォロワー数 × 100
                </p>
                <p className="text-lg font-semibold text-blue-600 mt-2">{avgEngagement}%</p>
              </div>
              <div className="bg-white p-3 rounded border">
                <h4 className="font-medium text-gray-700 mb-2">統計情報</h4>
                <div className="text-sm text-gray-600">
                  <p>総アカウント数: {totalAccounts}</p>
                  <p>基準通過: {passedAccounts}</p>
                  <p>通過率: {totalAccounts > 0 ? ((passedAccounts / totalAccounts) * 100).toFixed(1) : 0}%</p>
                </div>
              </div>
              <div className="bg-white p-3 rounded border">
                <h4 className="font-medium text-gray-700 mb-2">フォロワー分布</h4>
                <div className="text-xs text-gray-600 space-y-1">
                  <p>1K未満: {followerRanges.under1k}</p>
                  <p>1K-10K: {followerRanges.under10k}</p>
                  <p>10K-100K: {followerRanges.under100k}</p>
                  <p>100K以上: {followerRanges.over100k}</p>
                </div>
              </div>
            </div>
            
            {/* カテゴリ別統計 */}
            {Object.keys(categoryStats).length > 0 && (
              <div className="mt-4 bg-white p-3 rounded border">
                <h4 className="font-medium text-gray-700 mb-2">カテゴリ別統計</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                  {Object.entries(categoryStats).map(([category, stats]) => (
                    <div key={category} className="text-gray-600">
                      <span className="font-medium">{category}:</span> {stats.passed}/{stats.total}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* アクションバー */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* ドロップダウン */}
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">すべて({totalCount}件)</option>
                <option value="passed">基準通過({accounts.filter(a => a.standardPass).length}件)</option>
                <option value="failed">基準未達({accounts.filter(a => !a.standardPass).length}件)</option>
              </select>

              {/* 選択ボタン */}
              <button
                onClick={handleSelectAll}
                className="px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50"
              >
                表示中を全選択
              </button>
              <button
                onClick={handleDeselectAll}
                className="px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50"
              >
                選択解除
              </button>
            </div>

            {/* 右: 選択した件数を表示するボタン */}
            <button
              className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm hover:bg-orange-600"
              disabled={selectedAccounts.length === 0}
            >
              選択した{selectedAccounts.length}件をアカウント管理へ
            </button>
          </div>

          {/* アカウント一覧テーブル */}
          <div className="rounded-lg border bg-white shadow-sm">
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-2 text-gray-500">読み込み中...</p>
              </div>
            ) : error ? (
              <div className="text-center py-8 text-red-500">
                {error}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-4 py-3 text-left">
                        <input
                          type="checkbox"
                          checked={selectedAccounts.length === filteredAccounts.length && filteredAccounts.length > 0}
                          onChange={selectedAccounts.length === filteredAccounts.length ? handleDeselectAll : handleSelectAll}
                          className="rounded border-gray-300"
                        />
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-gray-900">アカウント</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-900">フォロワー</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-900">カテゴリ</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-900">3日内投稿</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-900">エンゲージメント</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-900">基準</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAccounts.map((account) => (
                      <tr key={account.id} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={selectedAccounts.includes(account.id)}
                            onChange={() => handleAccountSelect(account.id)}
                            className="rounded border-gray-300"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {/* アイコン */}
                            <div className="w-8 h-8 flex items-center justify-center rounded-full bg-orange-500 text-white text-sm font-medium">
                              {(account.displayName || account.username).charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-medium text-gray-900">
                                {account.displayName || account.username}
                              </div>
                              <div className="text-gray-500 text-xs">
                                @{account.username}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {parseInt(account.followers).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                            {account.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {account.recentPosts}件
                        </td>
                        <td className="px-4 py-3">
                          <div>
                            <div className="font-bold">
                              {account.engagementRate.toFixed(1)}%
                            </div>
                            <div className="text-xs text-gray-500">
                              {account.engagementSource}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {account.standardPass ? (
                            <div className="flex items-center gap-1 text-green-600">
                              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                              <span className="text-xs">通過</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 text-orange-600">
                              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                              </svg>
                              <span className="text-xs">未達</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CollectionHistoryDetail;