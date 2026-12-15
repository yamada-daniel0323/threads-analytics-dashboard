import React, { useState, useRef, useCallback } from 'react';
import { UploadIcon, DocumentIcon, CheckCircleIcon, ExclamationTriangleIcon } from '../../ui/Icons/index';
import { runCSVAccountsScraping } from '../../../lib/services/adminApi';

interface CSVBulkImportProps {
  onUpload?: (file: File) => Promise<void>;
  loading?: boolean;
  result?: {
    success: number;
    failed: number;
    total: number;
    errors?: Array<{ row: number; username: string; error: string }>;
  } | null;
  error?: string | null;
  onScrapingStart?: () => void;
  onScrapingComplete?: (result: any) => void;
  onScrapingError?: (error: string) => void;
}

const CSVBulkImport: React.FC<CSVBulkImportProps> = ({
  onUpload,
  loading = false,
  result = null,
  error = null,
  onScrapingStart,
  onScrapingComplete,
  onScrapingError
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [scrapingLoading, setScrapingLoading] = useState(false);
  const [scrapingResult, setScrapingResult] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ドラッグ&ドロップハンドラー
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        setSelectedFile(file);
      } else {
        alert('CSVファイルのみアップロード可能です。');
      }
    }
  }, []);

  // ファイル選択ハンドラー
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        setSelectedFile(file);
      } else {
        alert('CSVファイルのみアップロード可能です。');
      }
    }
  };

  // ファイル選択ボタンクリック
  const handleSelectClick = () => {
    fileInputRef.current?.click();
  };

  // アップロード実行
  const handleUpload = async () => {
    if (selectedFile && onUpload) {
      try {
        await onUpload(selectedFile);
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } catch (error) {
        console.error('Upload failed:', error);
      }
    }
  };

  // ファイルクリア
  const handleClearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // CSVアカウントのスクレイピング実行
  const handleRunScraping = async () => {
    setScrapingLoading(true);
    setScrapingResult(null);
    
    try {
      onScrapingStart?.();
      
      const result = await runCSVAccountsScraping({
        maxProfiles: 100, // デフォルトで100件まで
        timeout: 15 * 60 * 1000 // 15分タイムアウト
      });
      
      setScrapingResult(result);
      onScrapingComplete?.(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'CSVアカウントのスクレイピングに失敗しました';
      onScrapingError?.(errorMessage);
    } finally {
      setScrapingLoading(false);
    }
  };

  return (
    <div className="">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">CSV一括インポート</h2>
      
      {/* アップロードエリア */}
      <div
        className={`border-2 border-dashed rounded-lg flex flex-col items-center justify-center text-gray-500 hover:border-orange-400 transition h-48 mb-6 ${
          dragActive ? 'border-orange-400 bg-orange-50' : 'border-gray-300'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <UploadIcon className="w-12 h-12 text-gray-400 mb-4" />
        <p className="text-lg font-medium text-gray-700 mb-2">
          CSVファイルをドラッグ＆ドロップ または ファイルを選択
        </p>
        <button
          onClick={handleSelectClick}
          className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors"
          disabled={loading}
        >
          ファイルを選択
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>

      {/* 選択されたファイル表示 */}
      {selectedFile && (
        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <DocumentIcon className="w-8 h-8 text-gray-500" />
              <div>
                <p className="font-medium text-gray-900">{selectedFile.name}</p>
                <p className="text-sm text-gray-500">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>
            <div className="flex space-x-2">
              <button
                onClick={handleClearFile}
                className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                disabled={loading}
              >
                キャンセル
              </button>
              <button
                onClick={handleUpload}
                disabled={loading}
                className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'アップロード中...' : 'アップロード'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* エラー表示 */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-center space-x-2">
            <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />
            <h4 className="font-medium text-red-900">エラー</h4>
          </div>
          <p className="text-sm text-red-700 mt-2">{error}</p>
        </div>
      )}

      {/* アップロード結果表示 */}
      {result && (
        <div className={`rounded-lg p-4 mb-6 ${
          result.failed === 0 ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'
        }`}>
          <div className="flex items-center space-x-2 mb-3">
            {result.failed === 0 ? (
              <CheckCircleIcon className="w-5 h-5 text-green-600" />
            ) : (
              <ExclamationTriangleIcon className="w-5 h-5 text-yellow-600" />
            )}
            <h4 className={`font-medium ${
              result.failed === 0 ? 'text-green-900' : 'text-yellow-900'
            }`}>
              インポート結果
            </h4>
          </div>
          <div className={`text-sm ${
            result.failed === 0 ? 'text-green-700' : 'text-yellow-700'
          }`}>
            <p>総数: {result.total}件</p>
            <p>成功: {result.success}件</p>
            <p>失敗: {result.failed}件</p>
            {result.errors && result.errors.length > 0 && (
              <div className="mt-3">
                <p className="font-medium">エラー詳細:</p>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  {result.errors.map((error, index) => (
                    <li key={index}>
                      行{error.row}: {error.username} - {error.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          
          {/* スクレイピング実行ボタン */}
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <h5 className="font-medium text-gray-900 mb-1">CSVアカウントのスクレイピング</h5>
                <p className="text-sm text-gray-600">インポートしたアカウントのデータを収集します</p>
              </div>
              <button
                onClick={handleRunScraping}
                disabled={scrapingLoading}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {scrapingLoading ? 'スクレイピング中...' : 'スクレイピング実行'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* スクレイピング結果表示 */}
      {scrapingResult && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-center space-x-2 mb-3">
            <CheckCircleIcon className="w-5 h-5 text-blue-600" />
            <h4 className="font-medium text-blue-900">スクレイピング結果</h4>
          </div>
          <div className="text-sm text-blue-700">
            <p>ジョブID: {scrapingResult.jobId}</p>
            <p>対象アカウント数: {scrapingResult.accountCount}件</p>
            <p className="mt-2 text-blue-600">スクレイピングがバックグラウンドで開始されました。収集履歴タブで進行状況を確認できます。</p>
          </div>
        </div>
      )}

      {/* 下部のカード */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左下：CSVフォーマット例 */}
        <div className="bg-gray-50 rounded-lg border p-4 text-sm">
          <h3 className="font-medium text-gray-900 mb-3">CSVフォーマット例</h3>
          <div className="bg-white rounded border p-3 font-mono text-xs">
            <div className="text-gray-600 mb-1">username</div>
            <div className="text-gray-800">@yamada_startup</div>
            <div className="text-gray-800">@suzuki_marketing</div>
            <div className="text-gray-800">@tanaka_investor</div>
          </div>
        </div>

        {/* 右下：CSVインポートの利点 */}
        <div className="bg-green-50 rounded-lg border p-4 text-sm text-gray-700">
          <h3 className="font-medium text-gray-900 mb-3">CSVインポートの利点</h3>
          <ul className="space-y-2">
            <li className="flex items-start space-x-2">
              <span className="text-green-600 mt-0.5">•</span>
              <span>検索フェーズをスキップして高速処理</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="text-green-600 mt-0.5">•</span>
              <span>特定のアカウントの精確な取得</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="text-green-600 mt-0.5">•</span>
              <span>競合他社のフォロワーリストを分析</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="text-green-600 mt-0.5">•</span>
              <span>イベント参加者リストから一括取得</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default CSVBulkImport;