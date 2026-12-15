import React, { useState, useEffect } from 'react';
import { Search, FileText, Calendar } from 'lucide-react';
import Button from '../../ui/Button';

interface JobHistoryItem {
  jobId: string;
  type: string; // キーワード / CSV / スケジュール
  trigger: string; // トリガー名
  triggerInfo?: string; // 補足テキスト
  foundCount: number;
  passedCount: number;
  passRate: number;
  executedAt: string; // 実行日時
  duration: number; // 実行時間（秒）
  detailsCount: number; // 詳細件数
}

interface CollectionHistoryTabProps {
  onDetailClick?: (jobId: string) => void;
}

const CollectionHistoryTab: React.FC<CollectionHistoryTabProps> = ({ onDetailClick }) => {
  const [historyData, setHistoryData] = useState<JobHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // データを取得する関数
  const fetchHistoryData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/history');
      if (!response.ok) {
        throw new Error('Failed to fetch history data');
      }
      const result = await response.json();
      if (result.success) {
        setHistoryData(result.data || []);
      } else {
        throw new Error(result.error || 'Unknown error');
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error fetching history data:', err);
    } finally {
      setLoading(false);
    }
  };

  // コンポーネントマウント時にデータを取得
  useEffect(() => {
    fetchHistoryData();
  }, []);

  // 日時フォーマット関数
  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    // 例: 2024-01-20 14:30
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  // 実行時間フォーマット関数
  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}分${remainingSeconds}秒`;
  };

  // プログレスバーコンポーネント
  const ProgressBar: React.FC<{ percentage: number }> = ({ percentage }) => (
    <div className="flex items-center space-x-2">
      <div className="w-24 bg-gray-200 rounded-full h-2">
        <div
          className="bg-green-500 h-2 rounded-full transition-all duration-300"
          style={{ width: `${Math.min(Math.max(percentage, 0), 100)}%` }}
        />
      </div>
      <span className="text-sm text-gray-700 min-w-[3rem]">{Math.round(percentage)}%</span>
    </div>
  );

  const detectTypeLabel = (item: JobHistoryItem) => {
    const t = (item.type || '').toLowerCase();
    const trig = (item.trigger || '').toLowerCase();
    // CSV の判定
    if (t.includes('csv') || trig.includes('csv') || trig.includes('.csv')) {
      return 'CSV';
    }
    // スケジュール の判定
    if (
      t.includes('sched') ||
      t.includes('schedule') ||
      t.includes('スケジュール') ||
      trig.includes('schedule') ||
      trig.includes('スケジュール')
    ) {
      return 'スケジュール';
    }
    // それ以外はキーワード
    return 'キーワード';
  };

  const renderType = (item: JobHistoryItem) => {
    const label = detectTypeLabel(item);
    const common = 'w-4 h-4 text-gray-600';
    const icon = label === 'CSV' ? <FileText className={common} /> : label === 'スケジュール' ? <Calendar className={common} /> : <Search className={common} />;
    return (
      <div className="flex items-center gap-2 text-gray-700">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
    );
  };

  if (loading) {
    return (
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">収集履歴</h2>
        <p className="text-sm text-gray-600 mb-4">過去の実行履歴と収集アカウントの詳細</p>
        <div className="flex justify-center items-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">収集履歴</h2>
        <p className="text-sm text-gray-600 mb-4">過去の実行履歴と収集アカウントの詳細</p>
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-700">エラーが発生しました: {error}</p>
          <button
            onClick={fetchHistoryData}
            className="mt-2 px-3 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors"
          >
            再試行
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white rounded-xl shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900 mb-2">収集履歴</h2>
      <p className="text-sm text-gray-600 mb-4">過去の実行履歴と収集アカウントの詳細</p>
      
      {historyData.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-gray-500">収集履歴がありません</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm text-gray-700">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-2 font-medium text-gray-700">ジョブID</th>
                <th className="text-left py-3 px-2 font-medium text-gray-700">種別</th>
                <th className="text-left py-3 px-2 font-medium text-gray-700">トリガー</th>
                <th className="text-left py-3 px-2 font-medium text-gray-700">発見数/基準通過数</th>
                <th className="text-left py-3 px-2 font-medium text-gray-700">通過率</th>
                <th className="text-left py-3 px-2 font-medium text-gray-700">実行時間</th>
                <th className="text-left py-3 px-2 font-medium text-gray-700">アクション</th>
              </tr>
            </thead>
            <tbody>
              {historyData.map((item, index) => (
                <tr key={item.jobId} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-2">
                    <span className="text-sm font-mono text-gray-700" title={item.jobId}>
                      {item.jobId.length > 12 ? `${item.jobId.substring(0, 12)}...` : item.jobId}
                    </span>
                  </td>
                  <td className="py-3 px-2">
                    {renderType(item)}
                  </td>
                  <td className="py-3 px-2">
                    <div className="leading-tight">
                      <div className="font-semibold text-gray-900">
                        {item.trigger.length > 30 ? `${item.trigger.substring(0, 30)}...` : item.trigger}
                      </div>
                      {item.triggerInfo && (
                        <div className="text-xs text-gray-400">
                          {item.triggerInfo.length > 40 ? `${item.triggerInfo.substring(0, 40)}...` : item.triggerInfo}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-2">
                    <div className="text-sm cursor-help" title={`検索で発見: ${item.foundCount}件 → 基準通過: ${item.passedCount}件`}>
                      <span className="text-gray-700">{item.foundCount}</span>
                      <span className="mx-1 text-gray-500">→</span>
                      <span className="text-green-600">{item.passedCount}</span>
                    </div>
                  </td>
                  <td className="py-3 px-2">
                    <ProgressBar percentage={item.passRate} />
                  </td>
                  <td className="py-3 px-2">
                    <div className="text-sm">
                      <div className="text-gray-700">{formatDateTime(item.executedAt)}</div>
                      <div className="text-xs text-gray-400">{formatDuration(item.duration)}</div>
                    </div>
                  </td>
                  <td className="py-3 px-2">
                    <Button
                      onClick={() => onDetailClick?.(item.jobId)}
                      className="px-3 py-1 rounded-md text-sm bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100"
                    >
                      詳細（{item.detailsCount}件）
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      
      {/* リフレッシュボタン */}
      <div className="mt-4 flex justify-end">
        <Button
          onClick={fetchHistoryData}
          className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200"
        >
          更新
        </Button>
      </div>
    </div>
  );
};

export default CollectionHistoryTab;