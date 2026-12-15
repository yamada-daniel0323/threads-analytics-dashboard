import React, { useEffect, useState } from 'react';
import { DEFAULT_CONFIG } from '../../../utils/constants';

type Schedule = 'manual' | 'daily' | 'weekly' | 'monthly';

interface AdminSettings {
  scrapingConcurrency: number;
  requestTimeout: number;
  retryAttempts: number;
  paginationLimit: number;
  maintenanceMode: boolean;
  defaultSchedule: Schedule;
  enableBulkImport: boolean;
  enableDataSync: boolean;
  maxRunningJobs: number;
}

const STORAGE_KEY = 'admin_settings';

const SettingsTab: React.FC = () => {
  const [settings, setSettings] = useState<AdminSettings>({
    scrapingConcurrency: 2,
    requestTimeout: DEFAULT_CONFIG.REQUEST_TIMEOUT,
    retryAttempts: DEFAULT_CONFIG.RETRY_ATTEMPTS,
    paginationLimit: DEFAULT_CONFIG.PAGINATION_LIMIT,
    maintenanceMode: false,
    defaultSchedule: 'manual',
    enableBulkImport: true,
    enableDataSync: true,
    maxRunningJobs: 2,
  });
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch (e) {
      // noop
    }
  }, []);

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    const now = new Date();
    setSavedAt(now.toLocaleString());
  };

  const handleReset = () => {
    const defaults: AdminSettings = {
      scrapingConcurrency: 2,
      requestTimeout: DEFAULT_CONFIG.REQUEST_TIMEOUT,
      retryAttempts: DEFAULT_CONFIG.RETRY_ATTEMPTS,
      paginationLimit: DEFAULT_CONFIG.PAGINATION_LIMIT,
      maintenanceMode: false,
      defaultSchedule: 'manual',
      enableBulkImport: true,
      enableDataSync: true,
      maxRunningJobs: 2,
    };
    setSettings(defaults);
  };

  return (
    <div className="space-y-6">
      {/* システム設定 */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">システム設定</h2>
          {savedAt && (
            <span className="text-sm text-gray-500">最終保存: {savedAt}</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">同時実行数</label>
            <input
              type="number"
              min={1}
              max={10}
              value={settings.scrapingConcurrency}
              onChange={(e) => setSettings({ ...settings, scrapingConcurrency: Number(e.target.value) })}
              className="w-full h-10 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">スクレイピングの最大並列実行数</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">最大実行中ジョブ</label>
            <input
              type="number"
              min={1}
              max={20}
              value={settings.maxRunningJobs}
              onChange={(e) => setSettings({ ...settings, maxRunningJobs: Number(e.target.value) })}
              className="w-full h-10 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">同時に稼働可能なジョブ数の上限</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">リクエストタイムアウト (ms)</label>
            <input
              type="number"
              min={1000}
              step={500}
              value={settings.requestTimeout}
              onChange={(e) => setSettings({ ...settings, requestTimeout: Number(e.target.value) })}
              className="w-full h-10 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">外部リクエストのタイムアウト時間</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">再試行回数</label>
            <input
              type="number"
              min={0}
              max={10}
              value={settings.retryAttempts}
              onChange={(e) => setSettings({ ...settings, retryAttempts: Number(e.target.value) })}
              className="w-full h-10 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">失敗時に試行する最大回数</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ページネーションの件数</label>
            <input
              type="number"
              min={5}
              max={100}
              value={settings.paginationLimit}
              onChange={(e) => setSettings({ ...settings, paginationLimit: Number(e.target.value) })}
              className="w-full h-10 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">一覧表示の1ページあたりの件数</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">デフォルトスケジュール</label>
            <select
              value={settings.defaultSchedule}
              onChange={(e) => setSettings({ ...settings, defaultSchedule: e.target.value as Schedule })}
              className="w-full h-10 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            >
              <option value="manual">手動</option>
              <option value="daily">毎日</option>
              <option value="weekly">毎週</option>
              <option value="monthly">毎月</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">新規キーワードに適用される初期スケジュール</p>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-4">
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors"
          >
            保存
          </button>
          <button
            onClick={handleReset}
            className="px-4 py-2 bg-gray-100 text-gray-800 rounded-lg hover:bg-gray-200 transition-colors"
          >
            初期値に戻す
          </button>
        </div>
      </div>

      {/* 機能トグル */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-base font-semibold text-gray-900 mb-4">機能設定</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-gray-900">メンテナンスモード</p>
              <p className="text-sm text-gray-500">全機能を一時的に停止します</p>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only"
                checked={settings.maintenanceMode}
                onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
              />
              <span className={`w-10 h-6 flex items-center bg-gray-300 rounded-full p-1 transition-colors ${settings.maintenanceMode ? 'bg-orange-500' : 'bg-gray-300'}`}>
                <span className={`bg-white w-4 h-4 rounded-full shadow transform transition-transform ${settings.maintenanceMode ? 'translate-x-4' : ''}`}></span>
              </span>
            </label>
          </div>

          <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-gray-900">CSV一括インポート</p>
              <p className="text-sm text-gray-500">キーワードのCSV取り込みを有効にします</p>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only"
                checked={settings.enableBulkImport}
                onChange={(e) => setSettings({ ...settings, enableBulkImport: e.target.checked })}
              />
              <span className={`w-10 h-6 flex items-center bg-gray-300 rounded-full p-1 transition-colors ${settings.enableBulkImport ? 'bg-orange-500' : 'bg-gray-300'}`}>
                <span className={`bg-white w-4 h-4 rounded-full shadow transform transition-transform ${settings.enableBulkImport ? 'translate-x-4' : ''}`}></span>
              </span>
            </label>
          </div>

          <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
            <div>
              <p className="font-medium text-gray-900">データ同期</p>
              <p className="text-sm text-gray-500">収集結果の同期処理を有効にします</p>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only"
                checked={settings.enableDataSync}
                onChange={(e) => setSettings({ ...settings, enableDataSync: e.target.checked })}
              />
              <span className={`w-10 h-6 flex items-center bg-gray-300 rounded-full p-1 transition-colors ${settings.enableDataSync ? 'bg-orange-500' : 'bg-gray-300'}`}>
                <span className={`bg-white w-4 h-4 rounded-full shadow transform transition-transform ${settings.enableDataSync ? 'translate-x-4' : ''}`}></span>
              </span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsTab;