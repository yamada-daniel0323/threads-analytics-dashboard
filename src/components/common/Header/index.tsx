import React from 'react';
import { ArrowLeftIcon } from '../../ui/Icons/index';

interface HeaderAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'warning' | 'dark';
  icon?: React.ReactNode;
}

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: HeaderAction[];
  rightContent?: React.ReactNode;
  showLogo?: boolean;
  onMenuClick?: () => void;
  showMenuButton?: boolean;
  showBackButton?: boolean;
  onBackClick?: () => void;
}

const Header: React.FC<HeaderProps> = ({ 
  title, 
  subtitle, 
  actions = [], 
  rightContent,
  showLogo = true,
  onMenuClick,
  showMenuButton = false,
  showBackButton = false,
  onBackClick
}) => {
  return (
      <header className="bg-white border-b border-gray-200 px-6 mb-6">
        <div className="flex items-center justify-between h-20">
        {/* 左側: 戻るボタン、ハンバーガーメニュー、ロゴとタイトル */}
        <div className="flex items-center space-x-3 h-20">
          {showBackButton && (
            <button
              onClick={onBackClick}
              className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
              title="戻る"
            >
              <ArrowLeftIcon className="w-5 h-5" />
            </button>
          )}
          {showMenuButton && (
            <button
              onClick={onMenuClick}
              className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
          {showLogo && (
            <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-sm">T</span>
            </div>
          )}
          <div className="flex flex-col justify-center h-20">
            <h1 className="text-xl font-semibold text-gray-900 leading-6">{title}</h1>
            {subtitle && (
              <p className="text-sm text-gray-500 leading-5">{subtitle}</p>
            )}
          </div>
        </div>

        {/* 右側: 任意のコンテンツ or アクションボタン */}
        {rightContent ? (
          rightContent
        ) : (
          actions.length > 0 && (
            <div className="flex justify-end items-center space-x-3 h-20">
              {actions.map((action, index) => (
                <button
                  key={index}
                  onClick={action.onClick}
                  className={`
                    inline-flex items-center px-4 py-2 h-10 rounded-lg text-sm font-medium transition-colors
                    ${action.variant === 'primary' 
                      ? 'bg-orange-500 text-white hover:bg-orange-600' 
                      : action.variant === 'secondary'
                      ? 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                      : action.variant === 'danger'
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : action.variant === 'warning'
                      ? 'bg-yellow-500 text-white hover:bg-yellow-600'
                      : action.variant === 'dark'
                      ? 'bg-gray-800 text-white hover:bg-gray-900'
                      : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                    }
                  `}
                >
                  {action.icon && (
                    <span className="mr-2 flex items-center">{action.icon}</span>
                  )}
                  {action.label}
                </button>
              ))}
            </div>
          )
        )}
      </div>
    </header>
  );
};

export default Header;