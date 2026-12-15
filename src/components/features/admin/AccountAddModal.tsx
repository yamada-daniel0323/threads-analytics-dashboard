import React, { useEffect, useState } from 'react';

interface AccountAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStart?: (usernames: string[], mode: 'manual' | 'csv') => void;
}

const AccountAddModal: React.FC<AccountAddModalProps> = ({ isOpen, onClose, onStart }) => {
  const [mode, setMode] = useState<'manual' | 'csv'>('manual');
  const [inputText, setInputText] = useState('');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setMode('manual');
      setInputText('');
      setSelectedFileName(null);
      setSelectedFile(null);
    }
  }, [isOpen]);

  const handleStart = async () => {
    if (mode === 'manual') {
      const lines = inputText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
        .slice(0, 100);
      onStart?.(lines, 'manual');
      onClose();
      return;
    }

    // CSVモード
    if (!selectedFile) {
      alert('CSVファイルを選択してください');
      return;
    }
    try {
      const text = await selectedFile.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
        .slice(0, 100); // 最大100件に制限
      onStart?.(lines, 'csv');
      onClose();
    } catch (err) {
      console.error('CSV読み取りエラー', err);
      alert('CSVファイルの読み取りに失敗しました');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-[600px]">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">アカウントを追加</h3>

        <div className="flex gap-2 mb-4">
          <button
            className={
              `flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ` +
              (mode === 'manual'
                ? 'bg-orange-500 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200')
            }
            onClick={() => setMode('manual')}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lucide lucide-hash w-4 h-4 inline mr-1"
              aria-hidden="true"
            >
              <line x1="4" x2="20" y1="9" y2="9"></line>
              <line x1="4" x2="20" y1="15" y2="15"></line>
              <line x1="10" x2="8" y1="3" y2="21"></line>
              <line x1="16" x2="14" y1="3" y2="21"></line>
            </svg>
            直接入力
          </button>
          <button
            className={
              `flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ` +
              (mode === 'csv'
                ? 'bg-orange-500 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200')
            }
            onClick={() => setMode('csv')}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lucide lucide-file-text w-4 h-4 inline mr-1"
              aria-hidden="true"
            >
              <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path>
              <path d="M14 2v4a2 2 0 0 0 2 2h4"></path>
              <path d="M10 9H8"></path>
              <path d="M16 13H8"></path>
              <path d="M16 17H8"></path>
            </svg>
            CSVアップロード
          </button>
        </div>

        {mode === 'manual' ? (
          <>
            <textarea
              placeholder={
                '@username形式で入力（1行に1つ）\n例：\n@yamada_startup\n@suzuki_marketing\n\n最大100件まで'
              }
              className="w-full h-40 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm resize-none"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />
            <p className="text-xs text-slate-500 mt-2">※ 100件まで入力可能です</p>
          </>
        ) : (
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
            <label className="block text-sm font-medium text-slate-700 mb-2">CSVファイルを選択</label>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setSelectedFile(file);
                setSelectedFileName(file ? file.name : null);
              }}
              className="block w-full text-sm text-slate-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-orange-50 file:text-orange-700 hover:file:bg-orange-100"
            />
            {selectedFileName && (
              <p className="text-xs text-slate-500 mt-2">選択中: {selectedFileName}</p>
            )}
            <p className="text-xs text-slate-500 mt-2">ヘッダーなしで1列に`@username`を並べたCSVに対応</p>
          </div>
        )}

        <div className="flex items-center gap-3 mt-6">
          <button
            className="flex-1 px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600"
            onClick={handleStart}
          >
            取得開始
          </button>
          <button
            className="flex-1 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50"
            onClick={onClose}
          >
            キャンセル
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountAddModal;