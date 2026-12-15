"use client";
import React, { useEffect, useState } from 'react';
import { useNextAuth } from '../../../../hooks/useNextAuth';
import { MenuItem } from '../../../../types';
import { LogoutIcon, UserIcon } from '../../../ui/Icons/index';
import { storage } from '../../../../utils/helpers';

const SETTINGS_API = '/api/settings';

const PROFILE_STORAGE_KEY = 'user_profile_settings';

interface UserSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  menuItems: MenuItem[];
}

const UserSidebar: React.FC<UserSidebarProps> = ({ activeTab, setActiveTab, menuItems }) => {
  const { user, logout } = useNextAuth();
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [followerRange, setFollowerRange] = useState<string | null>(null);
  const [customFollowers, setCustomFollowers] = useState<number | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(SETTINGS_API, { method: 'GET' });
        if (res.ok) {
          const data = await res.json();
          const s = data?.settings;
          if (s) {
            setDisplayName(s.displayName ?? null);
            setFollowerRange(s.selectedRange ?? null);
            setCustomFollowers(typeof s.customFollowers === 'number' ? s.customFollowers : null);
            return;
          }
        }
        // Fallback: localStorage
        const raw = storage.get(PROFILE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.displayName) {
            setDisplayName(String(parsed.displayName));
          }
          if (parsed?.selectedRange) {
            setFollowerRange(parsed.selectedRange as string);
          }
          if (parsed?.customFollowers) {
            const val = Number(parsed.customFollowers);
            setCustomFollowers(Number.isFinite(val) ? val : null);
          }
        }
      } catch {
        // noop
      }
    };
    load();
    // 設定変更イベントで即時反映
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (typeof detail?.displayName !== 'undefined') {
        setDisplayName(detail.displayName ? String(detail.displayName) : null);
      }
      if (detail?.selectedRange) {
        setFollowerRange(detail.selectedRange as string);
      }
      if (typeof detail?.customFollowers !== 'undefined') {
        const val = Number(detail.customFollowers);
        setCustomFollowers(Number.isFinite(val) ? val : null);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('profile-settings:changed', handler as EventListener);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('profile-settings:changed', handler as EventListener);
      }
    };
  }, []);

  return (
    <div className="w-64 bg-white flex flex-col border-r border-gray-200">
      {/* ヘッダー */}
      <div className="h-20 flex items-center px-6 bg-[#FFF7EB] border-b border-gray-200">
        <div className="flex items-center">
          <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
            <UserIcon className="w-6 h-6 text-white" />
          </div>
          <div className="ml-3 flex flex-col">
            <span className="text-gray-900 font-bold">Threads Scraper</span>
            <span className="text-gray-600 text-sm">ユーザーダッシュボード</span>
          </div>
        </div>
      </div>
      
      {/* 概要カード（nav外） */}
      <div className="p-4">
        <div className="bg-orange-50 border border-orange-100 rounded-lg p-4 w-48 flex flex-col gap-2">
          <div className="user-card">
            <div className="user-followers text-2xl font-bold text-orange-500">
              {followerRange === 'その他' && customFollowers !== null
                ? customFollowers.toLocaleString()
                : (followerRange ? followerRange : '1,234')}
            </div>
            <div className="user-label text-sm text-gray-500">フォロワー</div>
            <div className="user-stage flex items-center gap-2 text-sm text-gray-700">📈 成長期：2,000〜5,000人を狙おう</div>
          </div>
        </div>
      </div>
      
      {/* ナビゲーション */}
      <nav className="flex-1">
        {/* カードとタブの区切り */}
        <div className="p-4 border-t border-gray-200">
          <ul className="space-y-2">
            {menuItems.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center p-3 transition-colors ${
                    activeTab === item.id
                      ? 'bg-orange-500 text-white rounded-lg'
                      : 'text-gray-700 hover:bg-orange-50 hover:text-orange-500 rounded-l-lg'
                  }`}
                >
                  {item.icon}
                  <span className="ml-3">{item.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* ユーザー情報とログアウト */}
      <div className="p-4 border-t border-gray-200">
        <div className="flex items-center mb-3">
          <div className="w-8 h-8 bg-orange-400 rounded-full flex items-center justify-center">
            <span className="text-sm font-medium">{(displayName || user?.name || '')?.charAt(0)}</span>
          </div>
          <div className="ml-3">
            <p className="text-sm font-medium">{displayName || user?.name}</p>
            <p className="text-xs text-black">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full bg-[#F97316] hover:bg-[#ea580c] text-white py-2 px-4 rounded-lg transition-colors"
        >
          ログアウト
        </button>
      </div>
    </div>
  );
};

export default UserSidebar;