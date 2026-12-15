import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Input } from '../../ui/Input';
import { Checkbox } from '../../ui/Checkbox';
import Button from '../../ui/Button';
import { MagnifyingGlassIcon, TrashIcon, PencilIcon } from '../../ui/Icons/index';
import { useNextAuth } from '../../../hooks/useNextAuth';

export interface MyListAccount {
  id: number | string;
  name: string;
  username: string; // includes leading '@'
  category: string;
  savedAt: string; // YYYY-MM-DD
  followers: number; // raw number
  bio: string; // may contain newlines
  memo: string;
  avatar?: string; // プロフィール画像URL
}

interface MyListTabProps {
  accounts?: MyListAccount[];
  onFollow?: (id: number | string) => void;
  onDelete?: (ids: (number | string)[]) => void;
  onEditMemo?: (id: number | string, memo: string) => void;
  className?: string;
}

// APIから取得したお気に入りを表示するため、デフォルトは空
const defaultAccounts: MyListAccount[] = [];

const formatNumber = (n: number) => new Intl.NumberFormat('ja-JP').format(n);

const MyListTab: React.FC<MyListTabProps> = ({ accounts = defaultAccounts, onFollow, onDelete, onEditMemo, className = '' }) => {
  const { user } = useNextAuth();
  const [items, setItems] = useState<MyListAccount[]>(accounts);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('すべて');
  const [sortBy, setSortBy] = useState<string>('保存日が新しい順');
  const [selected, setSelected] = useState<(number | string)[]>([]);
  const [editingMemoId, setEditingMemoId] = useState<number | string | null>(null);
  const [memoDraft, setMemoDraft] = useState<string>('');

  useEffect(() => {
    setItems(accounts);
  }, [accounts]);

  const fetchFavorites = useCallback(async () => {
    if (!user?.id) return; // 未ログイン時は何もしない
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/favorites?userId=${encodeURIComponent(user.id)}&page=1&limit=50`);
      if (!res.ok) throw new Error('Failed to fetch favorites');
      const data = await res.json();
      const mapped: MyListAccount[] = (data.profiles || []).map((p: any) => ({
        id: p.id,
        name: p.name || p.username,
        username: p.username?.startsWith('@') ? p.username : `@${p.username}`,
        category: p.category || 'その他',
        savedAt: p.favoritedAt ? p.favoritedAt.substring(0, 10) : (p.lastPostDate ? p.lastPostDate.substring(0, 10) : ''),
        followers: typeof p.followers === 'number' ? p.followers : Number(p.followers || 0),
        bio: p.bio || '',
        memo: '',
        avatar: p.avatar || null,
      }));
      setItems(mapped);
    } catch (e) {
      console.error('Error fetching favorites:', e);
      setError('マイリストの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  // 初回・ユーザーID変化時にお気に入りを取得
  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  // 検索ページなどからの変更イベントで再取得して同期
  useEffect(() => {
    const onChanged = () => { fetchFavorites(); };
    if (typeof window !== 'undefined') {
      window.addEventListener('favorites:changed', onChanged);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('favorites:changed', onChanged);
      }
    };
  }, [fetchFavorites]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    let list = items.filter((a) => {
      const inCategory = category === 'すべて' || a.category === category;
      const inText = term === '' || [a.name, a.username, a.memo].some((t) => t.toLowerCase().includes(term));
      return inCategory && inText;
    });

    switch (sortBy) {
      case '保存日が新しい順':
        list = list.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
        break;
      case '保存日が古い順':
        list = list.sort((a, b) => a.savedAt.localeCompare(b.savedAt));
        break;
      case 'フォロワー数が多い順':
        list = list.sort((a, b) => b.followers - a.followers);
        break;
      case 'フォロワー数が少ない順':
        list = list.sort((a, b) => a.followers - b.followers);
        break;
      default:
        break;
    }
    return list;
  }, [items, search, category, sortBy]);

  const allSelected = selected.length > 0 && selected.length === filtered.length;

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelected(filtered.map((a) => a.id));
    } else {
      setSelected([]);
    }
  };

  const handleSelectOne = (id: number | string, checked: boolean) => {
    setSelected((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)));
  };

  const handleDeleteSelected = () => {
    if (selected.length === 0) return;
    // APIへ削除(お気に入り解除)を連続実行
    const doDelete = async () => {
      if (!user?.id) {
        setItems((prev) => prev.filter((a) => !selected.includes(a.id)));
        onDelete?.(selected);
        setSelected([]);
        return;
      }
      try {
        await Promise.all(selected.map(async (profileId) => {
          const res = await fetch('/api/favorites', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.id, profileId })
          });
          if (!res.ok) throw new Error('Failed to remove favorite');
          // 検索ページなどへ同期イベントを通知
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('favorites:changed', { detail: { profileId, bookmarked: false } }));
          }
        }));
        setItems((prev) => prev.filter((a) => !selected.includes(a.id)));
        onDelete?.(selected);
      } catch (e) {
        console.error('Error removing favorites:', e);
        setError('お気に入りの削除に失敗しました');
      } finally {
        setSelected([]);
      }
    };
    doDelete();
  };

  const startEditMemo = (acc: MyListAccount) => {
    setEditingMemoId(acc.id);
    setMemoDraft(acc.memo || '');
  };

  const saveMemo = (id: number | string) => {
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, memo: memoDraft } : a)));
    onEditMemo?.(id, memoDraft);
    setEditingMemoId(null);
    setMemoDraft('');
  };

  const cancelMemo = () => {
    setEditingMemoId(null);
    setMemoDraft('');
  };

  const categories = ['すべて', 'ビジネス', 'マーケティング', 'テクノロジー', 'デザイン', 'その他'];
  const sortOptions = ['保存日が新しい順', '保存日が古い順', 'フォロワー数が多い順', 'フォロワー数が少ない順'];

  const initialOf = (name: string) => (name && name.length > 0 ? name.charAt(0) : '?');

  return (
    <div className={`space-y-4 ${className}`}>
      {/* 検索・フィルターバー */}
      <div className="flex flex-col mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="アカウント名、ユーザー名、メモで検索..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 w-[400px]"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm"
            >
              {sortOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <button
              onClick={handleDeleteSelected}
              className="inline-flex items-center px-3 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-red-50 hover:text-red-600"
              aria-label="選択を削除"
            >
              <TrashIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between mt-2">
          <label className="flex items-center text-sm text-gray-700">
            <Checkbox
              checked={allSelected}
              onChange={(e) => handleSelectAll(e.target.checked)}
              className="mr-2"
            />
            すべて選択
          </label>
          <div className="text-sm text-gray-600">保存済み: {items.length} 件</div>
        </div>
      </div>

      {/* アカウントカード一覧 */}
      <div className="space-y-4">
        {filtered.map((acc) => (
          <div key={acc.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex flex-col gap-3">
              {/* カード上部（基本情報） */}
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={selected.includes(acc.id)}
                    onChange={(e) => handleSelectOne(acc.id, e.target.checked)}
                    className="mt-1"
                  />
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-orange-400 text-white font-bold overflow-hidden">
                    {acc.avatar ? (
                      <img 
                        src={`/api/avatar-proxy?url=${encodeURIComponent(acc.avatar)}`}
                        alt={acc.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          // 画像読み込みエラー時は文字アイコンにフォールバック
                          const target = e.target as HTMLImageElement;
                          target.style.display = 'none';
                          const parent = target.parentElement;
                          if (parent) {
                            parent.innerHTML = initialOf(acc.name);
                          }
                        }}
                      />
                    ) : (
                      initialOf(acc.name)
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-semibold text-gray-900">{acc.name}</span>
                      <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md">{acc.category}</span>
                    </div>
                    <div className="text-sm text-gray-500">{acc.username}</div>
                    <div className="text-xs text-gray-400">{acc.savedAt}に保存</div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-700">{formatNumber(acc.followers)} フォロワー</span>
                </div>
              </div>

              {/* カード中央（説明文） */}
              <div>
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{acc.bio}</p>
              </div>

              {/* カード下部（メモ欄＋アクション） */}
              <div>
                <div className="bg-gray-50 rounded-md px-4 py-3 mt-2 flex justify-between items-center">
                  <div className="text-sm text-gray-700">
                    {editingMemoId === acc.id ? (
                      <input
                        value={memoDraft}
                        onChange={(e) => setMemoDraft(e.target.value)}
                        className="w-full border border-gray-300 rounded-md px-2 py-1 text-sm"
                      />
                    ) : (
                      acc.memo || 'メモはありません'
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {editingMemoId === acc.id ? (
                      <>
                        <Button variant="outline" size="sm" onClick={() => saveMemo(acc.id)} className="text-gray-700">保存</Button>
                        <Button variant="ghost" size="sm" onClick={cancelMemo} className="text-gray-700">キャンセル</Button>
                      </>
                    ) : (
                      <button
                        onClick={() => startEditMemo(acc)}
                        className="inline-flex items-center px-3 py-2 rounded-md bg-orange-500 text-white hover:bg-orange-600"
                      >
                        <PencilIcon className="w-4 h-4" />
                        <span className="ml-1 text-sm">編集</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2 justify-end">
                  <button
                    onClick={() => onFollow?.(acc.id)}
                    className="px-4 py-2 bg-black text-white rounded-md text-sm hover:bg-gray-800"
                  >
                    フォロー
                  </button>
                  <button
                    onClick={async () => {
                      // 個別削除（お気に入り解除）
                      if (user?.id) {
                        try {
                          const res = await fetch('/api/favorites', {
                            method: 'DELETE',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ userId: user.id, profileId: acc.id })
                          });
                          if (!res.ok) throw new Error('Failed to remove favorite');
                          // 検索ページなどへ同期イベントを通知
                          if (typeof window !== 'undefined') {
                            window.dispatchEvent(new CustomEvent('favorites:changed', { detail: { profileId: acc.id, bookmarked: false } }));
                          }
                        } catch (e) {
                          console.error('Error removing favorite:', e);
                          setError('お気に入りの削除に失敗しました');
                          return;
                        }
                      }
                      setItems((prev) => prev.filter((a) => a.id !== acc.id));
                      onDelete?.([acc.id]);
                      setSelected((prev) => prev.filter((x) => x !== acc.id));
                    }}
                    className="h-9 w-9 flex items-center justify-center rounded-md border border-gray-300 text-gray-500 hover:text-red-600 hover:border-red-400"
                    aria-label="削除"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="bg-white rounded-xl border border-gray-100 p-12 text-center text-gray-500">読み込み中...</div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="bg-white rounded-xl border border-gray-100 p-12 text-center text-gray-500">
            保存済みアカウントがありません
          </div>
        )}
        {error && (
          <div className="bg-red-50 rounded-xl border border-red-200 p-4 text-red-700 mt-4">{error}</div>
        )}
      </div>
    </div>
  );
};

export default MyListTab;