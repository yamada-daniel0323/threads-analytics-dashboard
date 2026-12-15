import React from 'react';
import { useNextAuth } from '../../../../hooks/useNextAuth';
import { MenuItem } from '../../../../types';
import { UserIcon } from '../../../ui/Icons/index';

interface AdminSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  menuItems: MenuItem[];
}

const AdminSidebar: React.FC<AdminSidebarProps> = ({ activeTab, setActiveTab, menuItems }) => {
  const { user, logout } = useNextAuth();

  return (
    <div className="w-64 h-full bg-white flex flex-col border-r border-gray-200">
      {/* ヘッダー */}
      <div className="h-20 flex items-center px-6 bg-[#FFF7EB] border-b border-gray-200">
        <div className="flex items-center">
          <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
            <UserIcon className="w-6 h-6 text-white" />
          </div>
          <div className="ml-3 flex flex-col">
            <span className="text-gray-900 font-bold">Thrends</span>
            <span className="text-gray-600 text-sm">管理者ダッシュボード</span>
          </div>
        </div>
      </div>

      {/* ナビゲーション */}
      <nav className="flex-1 p-4">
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
      </nav>

      {/* ユーザー情報とログアウト */}
      <div className="p-4 border-t border-gray-200">
        <div className="flex items-center mb-3">
          <div className="w-8 h-8 bg-orange-400 rounded-full flex items-center justify-center">
            <span className="text-sm font-medium">{user?.name?.charAt(0)}</span>
          </div>
          <div className="ml-3">
            <p className="text-sm font-medium">{user?.name}</p>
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

export default AdminSidebar;