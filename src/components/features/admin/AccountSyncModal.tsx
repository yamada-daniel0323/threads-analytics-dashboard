import React, { useState, useEffect } from 'react';

interface AccountSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (syncType: 'active' | 'published' | 'all') => void;
  isSyncing?: boolean;
}

interface SyncOption {
  type: 'active' | 'published' | 'all';
  title: string;
  description: string;
  count: number;
  recommended?: boolean;
}

const AccountSyncModal: React.FC<AccountSyncModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isSyncing = false
}) => {
  const [selectedType, setSelectedType] = useState<'active' | 'published' | 'all'>('active');
  const [accounts, setAccounts] = useState<SyncOption[]>([]);

  // アカウント数を取得
  useEffect(() => {
    if (isOpen) {
      fetchAccountCounts();
    }
  }, [isOpen]);

  const fetchAccountCounts = async () => {
    try {
      const [activeCount, publishedCount, allCount] = await Promise.all([
        fetchActiveAccountsCount(),
        fetchPublishedAccountsCount(),
        fetchAllAccountsCount()
      ]);

      setAccounts([
        {
          type: 'active',
          title: 'アクティブアカウントのみ',
          description: '7日以内に投稿があるアカウント',
          count: activeCount,
          recommended: true
        },
        {
          type: 'published',
          title: '公開中のみ',
          description: 'ユーザーに表示されているアカウント',
          count: publishedCount,
          recommended: false
        },
        {
          type: 'all',
          title: 'すべて同期',
          description: '非推奨：コストが高額になります',
          count: allCount,
          recommended: false
        }
      ]);
    } catch (error) {
      console.error('Failed to fetch account counts:', error);
    }
  };

  const fetchActiveAccountsCount = async (): Promise<number> => {
    try {
      const response = await fetch('/api/admin/accounts?filter=active');
      const data = await response.json();
      return data.metrics?.activeAccounts || data.total || 0;
    } catch (error) {
      return 0;
    }
  };

  const fetchPublishedAccountsCount = async (): Promise<number> => {
    try {
      const response = await fetch('/api/admin/accounts?status=PUBLISHED');
      const data = await response.json();
      return data.metrics?.publishedAccounts || 0;
    } catch (error) {
      return 0;
    }
  };

  const fetchAllAccountsCount = async (): Promise<number> => {
    try {
      const response = await fetch('/api/admin/accounts');
      const data = await response.json();
      return data.metrics?.totalAccounts || 0;
    } catch (error) {
      return 0;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-[500px]">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">データ同期設定</h3>
        
        <div className="space-y-3 mb-6">
          {accounts.map((account) => (
            <button
              key={account.type}
              onClick={() => setSelectedType(account.type)}
              disabled={isSyncing}
              className={`w-full px-4 py-3 border rounded-lg transition-colors text-left ${
                account.type === 'all'
                  ? selectedType === account.type
                    ? 'bg-red-50 border-red-300'
                    : 'bg-white border-red-200 hover:bg-red-50'
                  : selectedType === account.type
                  ? 'bg-blue-50 border-blue-300'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              } ${isSyncing ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p
                    className={`text-sm font-medium ${
                      account.type === 'all' ? 'text-red-900' : 'text-slate-900'
                    }`}
                  >
                    {account.title}
                  </p>
                  <p
                    className={`text-xs ${
                      account.type === 'all' ? 'text-red-500' : 'text-slate-500'
                    }`}
                  >
                    {account.description}
                  </p>
                </div>
                <span
                  className={`text-sm ${
                    account.type === 'all' ? 'text-red-700' : 'text-slate-700'
                  }`}
                >
                  {account.count}件
                </span>
              </div>
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-500 mb-4">
          ※ 同期はフォロワー数と最終投稿日のみ更新します<br />
          ※ 1件あたり約$0.02のコストがかかります
        </p>

        <div className="flex space-x-3">
          <button
            onClick={onClose}
            disabled={isSyncing}
            className="flex-1 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            キャンセル
          </button>
          <button
            onClick={() => onConfirm(selectedType)}
            disabled={isSyncing}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSyncing ? '同期中...' : '同期開始'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountSyncModal;

