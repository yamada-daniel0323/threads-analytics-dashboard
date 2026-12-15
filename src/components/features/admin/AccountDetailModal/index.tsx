import React, { useState } from 'react';
import { X, ExternalLink, Calendar, Users, TrendingUp, MessageCircle, Heart, Share, Info, Star } from 'lucide-react';
import { Account } from '../../../../types';

interface AccountDetailModalProps {
  account: Account | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleFeatured?: (id: string) => void;
}

const AccountDetailModal: React.FC<AccountDetailModalProps> = ({ account, isOpen, onClose, onToggleFeatured }) => {
  const [showERTooltip, setShowERTooltip] = useState(false);

  const getPriorityText = (priority: string) => {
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
  
  if (!isOpen || !account) return null;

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

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        {/* Background overlay */}
        <div 
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
        ></div>

        {/* Modal panel */}
        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
          {/* Header */}
          <div className="bg-white px-6 py-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">
                アカウント詳細
              </h3>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="bg-white px-6 py-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column - Basic Info */}
              <div className="space-y-6">
                {/* Profile Section */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">プロフィール情報</h4>
                  <div className="flex items-start space-x-4">
                    <div className="flex-shrink-0 relative">
                      {account.avatar ? (
                        <img 
                          src={`/api/avatar-proxy?url=${encodeURIComponent(account.avatar)}`}
                          alt={account.name || account.username || 'Profile'}
                          className="w-16 h-16 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-16 h-16 bg-orange-500 rounded-full flex items-center justify-center text-white font-semibold text-xl">
                          {account.name ? account.name.charAt(0).toUpperCase() : (account.username ? account.username.charAt(0).toUpperCase() : '?')}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <h5 className="text-lg font-semibold text-gray-900 truncate">
                          {account.name || account.username || 'Unknown'}
                        </h5>
                      </div>
                      <p className="text-sm text-gray-500">@{account.username || 'unknown'}</p>
                      {account.bio && (
                        <p className="text-sm text-gray-700 mt-2">{account.bio}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Stats Section */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">統計情報</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <div className="flex items-center justify-center mb-1">
                        <Users className="w-4 h-4 text-blue-500 mr-1" />
                        <span className="text-sm text-gray-500">フォロワー</span>
                      </div>
                      <p className="text-xl font-semibold text-gray-900">
                        {(account.followers || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center mb-1">
                        <Users className="w-4 h-4 text-green-500 mr-1" />
                        <span className="text-sm text-gray-500">フォロー中</span>
                      </div>
                      <p className="text-xl font-semibold text-gray-900">
                        {(account.following || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-center relative">
                      <div className="flex items-center justify-center mb-1">
                        <TrendingUp className="w-4 h-4 text-purple-500 mr-1" />
                        <span className="text-sm text-gray-500">ER率</span>
                        <button
                          className="ml-1 text-gray-400 hover:text-gray-600"
                          onMouseEnter={() => setShowERTooltip(true)}
                          onMouseLeave={() => setShowERTooltip(false)}
                        >
                          <Info className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="text-xl font-semibold text-gray-900">
                        {account.er ? account.er.toFixed(2) : '0.00'}%
                      </p>
                      
                      {/* ツールチップ */}
                      {showERTooltip && (
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-64 bg-gray-900 text-white text-xs rounded-lg p-3 shadow-lg z-50">
                          <div className="text-center">
                            <div className="font-semibold mb-1">重み付きエンゲージメント率</div>
                            <div className="text-gray-300">
                              最新30投稿を対象とした重み付き計算：<br/>
                              • いいね × 1.0<br/>
                              • コメント × 1.5<br/>
                              • リポスト × 2.0
                            </div>
                          </div>
                          {/* 矢印 */}
                          <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
                        </div>
                      )}
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center mb-1">
                        <MessageCircle className="w-4 h-4 text-orange-500 mr-1" />
                        <span className="text-sm text-gray-500">投稿数</span>
                      </div>
                      <p className="text-xl font-semibold text-gray-900">
                        {0}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Category & Status */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">カテゴリ・ステータス</h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">カテゴリ</span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        {account.category || 'Unknown'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">ステータス</span>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        account.status === 'published' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {account.status === 'published' ? '公開中' : '非表示'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-700">優先度</span>
                      <span className={`px-3 py-1 rounded-lg text-sm font-medium ${getPriorityText(account.priority).color}`}>
                        {getPriorityText(account.priority).text}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column - Activity Info */}
              <div className="space-y-6">
                {/* Activity Section */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">アクティビティ情報</h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">最終投稿</span>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">
                          {getRelativeTime(account.lastPostAt)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatDate(account.lastPostAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">平均いいね数</span>
                      <div className="flex items-center">
                        <Heart className="w-4 h-4 text-red-500 mr-1" />
                        <span className="text-sm font-medium text-gray-900">
                          {(0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">引用ツイート</span>
                      <span className={`text-sm font-medium ${false ? 'text-green-600' : 'text-gray-400'}`}>
                        {false ? 'あり' : 'なし'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">リプライ</span>
                      <span className={`text-sm font-medium ${false ? 'text-green-600' : 'text-gray-400'}`}>
                        {false ? 'あり' : 'なし'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Timestamps */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">タイムスタンプ</h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">作成日時</span>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">
                          {formatDate(account.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">更新日時</span>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">
                          {formatDate(account.updatedAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">アクション</h4>
                  <div className="space-y-2">
                    <button
                      onClick={() => window.open(`https://threads.net/@${account.username}`, '_blank')}
                      className="w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Threadsで表示
                    </button>

                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="bg-gray-50 px-6 py-3">
            <div className="flex justify-end">
              <button
                onClick={onClose}
                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccountDetailModal;