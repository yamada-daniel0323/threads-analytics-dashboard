import React from 'react';
import { Account } from '../../types';

interface ProfileHoverCardProps {
  account: Account;
  source?: string;
  lastPostLabel?: string;
}

const ProfileHoverCard: React.FC<ProfileHoverCardProps> = ({ account, source = 'csv:batch_upload_001.csv', lastPostLabel }) => {
  const handle = account.username ? `@${account.username}` : '';
  const followersLabel = typeof account.followers === 'number' ? `${account.followers.toLocaleString()} フォロワー` : '';

  // ステータスや優先度のラベルはカード内では非表示にします

  const formatRelativeLastPost = (dateString?: string | null): string => {
    if (!dateString) return '不明';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '不明';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const hourMs = 60 * 60 * 1000;
    const monthMs = 30 * 24 * 60 * 60 * 1000;
    const yearMs = 365 * 24 * 60 * 60 * 1000;

    if (diffMs < monthMs) {
      const hours = Math.max(1, Math.floor(diffMs / hourMs));
      return `${hours}時間前`;
    } else if (diffMs < yearMs) {
      const months = Math.max(1, Math.floor(diffMs / monthMs));
      return `${months}ヶ月前`;
    } else {
      const years = Math.max(1, Math.floor(diffMs / yearMs));
      return `${years}年前`;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow border border-gray-200 p-4 w-80">
      {/* ヘッダー部分（アイコンを削除し、名前とハンドルのみ） */}
      <div className="flex items-start">
        <div className="flex flex-col">
          <span className="font-semibold text-gray-900 text-sm">{account.name || account.username || 'Unknown'}</span>
          <span className="text-xs text-gray-500">{handle}</span>
        </div>
      </div>

      {/* 本文（プロフィール文） */}
      <div className="text-xs text-gray-700 mt-2 leading-snug">
        {account.bio ? account.bio : 'プロフィール情報なし'}
      </div>

      {/* タグ（カテゴリのみ表示） */}
      <div className="flex space-x-2 mt-2">
        {account.category && (
          <span className="px-2 py-0.5 rounded-md text-xs bg-gray-100 text-gray-700">{account.category}</span>
        )}
      </div>

      {/* 下部情報 */}
      <div className="flex justify-between items-center mt-3 text-xs text-gray-500">
        <span>{followersLabel}</span>
        <span>{`最終投稿: ${lastPostLabel || formatRelativeLastPost(account.lastPostAt)}`}</span>
      </div>

      {/* フッター */}
      <div className="mt-3 pt-2 border-t border-gray-200 text-xs text-gray-400">{`収集元: ${source}`}</div>
    </div>
  );
};

export default ProfileHoverCard;