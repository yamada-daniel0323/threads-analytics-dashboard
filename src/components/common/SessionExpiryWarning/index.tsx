import React, { useState, useEffect } from 'react';
import { useNextAuth } from '../../../hooks/useNextAuth';
import { getSessionRemainingMinutes } from '../../../utils/sessionUtils';
import { useSession } from 'next-auth/react';

interface SessionExpiryWarningProps {
  warningMinutes?: number; // 何分前から警告を表示するか（デフォルト: 60分）
}

const SessionExpiryWarning: React.FC<SessionExpiryWarningProps> = ({ 
  warningMinutes = 60 
}) => {
  const { data: session } = useSession();
  const { isSessionNearExpiry, logout } = useNextAuth();
  const [isVisible, setIsVisible] = useState(false);
  const [remainingMinutes, setRemainingMinutes] = useState(0);

  useEffect(() => {
    if (isSessionNearExpiry && session) {
      const remaining = getSessionRemainingMinutes(session);
      setRemainingMinutes(remaining);
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  }, [isSessionNearExpiry, session]);

  // 1分ごとに残り時間を更新
  useEffect(() => {
    if (!isVisible) return;

    const interval = setInterval(() => {
      if (session) {
        const remaining = getSessionRemainingMinutes(session);
        setRemainingMinutes(remaining);
        
        if (remaining <= 0) {
          setIsVisible(false);
        }
      }
    }, 60000); // 1分ごと

    return () => clearInterval(interval);
  }, [isVisible, session]);

  const handleExtendSession = () => {
    // セッションを延長するには、新しいリクエストを送信する
    // ここでは単純にページをリロードしてセッションを更新
    window.location.reload();
  };

  const handleLogout = () => {
    logout();
  };

  if (!isVisible || remainingMinutes <= 0) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded shadow-lg z-50 max-w-sm">
      <div className="flex items-center">
        <div className="flex-shrink-0">
          <svg className="h-5 w-5 text-yellow-500" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        </div>
        <div className="ml-3">
          <p className="text-sm font-medium">
            セッション期限切れ警告
          </p>
          <p className="text-sm">
            あと{remainingMinutes}分でセッションが期限切れになります。
          </p>
          <div className="mt-2 flex space-x-2">
            <button
              onClick={handleExtendSession}
              className="bg-yellow-500 hover:bg-yellow-600 text-white text-xs px-3 py-1 rounded"
            >
              延長
            </button>
            <button
              onClick={handleLogout}
              className="bg-gray-500 hover:bg-gray-600 text-white text-xs px-3 py-1 rounded"
            >
              ログアウト
            </button>
          </div>
        </div>
        <div className="ml-auto pl-3">
          <button
            onClick={() => setIsVisible(false)}
            className="text-yellow-500 hover:text-yellow-600"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default SessionExpiryWarning;