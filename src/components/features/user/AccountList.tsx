import React, { useState } from 'react';
import { Bookmark, User } from 'lucide-react';
import Button from '../../ui/Button';

interface AccountItem {
  id: number | string;
  name: string;
  username: string; // includes leading '@'
  bio: string; // may contain newlines
  followers: string; // formatted number string
  avatar?: string;
  category?: string;
  isBookmarked?: boolean;
}

interface AccountListProps {
  accounts?: AccountItem[];
  onFollow?: (id: string | number) => void;
  onBookmark?: (id: string | number) => void;
}

const defaultAccounts: AccountItem[] = [
  {
    id: 1,
    name: 'でぷれ｜売上直結マーケ特化型AI活用術',
    username: '@ai_depression0',
    bio: '【GPTs販売の始祖】\n🔥note自動生成AI「ゼウス」：3日で1,300万円\n💰ローンチ制作AI「アーサー」：1週間で3000万\n💡非接客系で13事業運用\n🤝100人以上にAIコンサル、17社のAI顧問\n本物のAI活用術を知りたい人はフォロー👇',
    followers: '3,079',
  },
  {
    id: 2,
    name: '田中マーケター',
    username: '@tanaka_marketer',
    bio: 'マーケティング戦略とブランディングについて発信中。\nスタートアップの成長支援をしています。\nDX推進のコンサルティングも実施。\n毎日マーケティングTipsを投稿しています。',
    followers: '2,468',
  },
  {
    id: 3,
    name: '佐藤｜デザイナー',
    username: '@sato_designer',
    bio: 'UI/UXデザイナー。\n使いやすさと美しさを両立したデザインを追求。\nデザインTipsを毎日発信しています。\nお仕事のご依頼はDMまで📩',
    followers: '3,156',
  },
  {
    id: 4,
    name: '鈴木｜エンジニア',
    username: '@suzuki_tech',
    bio: 'フルスタックエンジニア。\nWeb開発の技術情報とキャリアについて発信。\nReact / Next.js / TypeScript。\nプログラミング学習の相談も受け付けています。',
    followers: '2,847',
  },
  {
    id: 5,
    name: '中村｜PM',
    username: '@nakamura_pm',
    bio: 'プロダクトマネージャー。\n事業とユーザー価値を両立するロードマップ設計。\nプロダクト戦略とチーム作りについて発信。',
    followers: '1,982',
  },
  {
    id: 6,
    name: '小林｜AI研究',
    username: '@kobayashi_ai',
    bio: 'AIリサーチャー。\nLLMの応用と倫理について考察。\n最新論文の要約を日々共有します。',
    followers: '2,231',
  },
  {
    id: 7,
    name: '伊藤｜グロース',
    username: '@ito_growth',
    bio: 'グロースハッカー。\nCPA最適化とオンボーディング改善に注力。\n実践的な施策を定期的に解説。',
    followers: '3,021',
  },
  {
    id: 8,
    name: '渡辺｜データ',
    username: '@watanabe_data',
    bio: 'データアナリスト。\nSQL/BI/可視化。\nビジネス意思決定に活きる分析の進め方を発信。',
    followers: '2,604',
  },
];

const AvatarOrInitial: React.FC<{ label: string; avatar?: string }> = ({ label, avatar }) => {
  const [loadError, setLoadError] = useState(false);
  const showImage = !!avatar && !loadError;
  if (showImage) {
    return (
      <img
        src={`/api/avatar-proxy?url=${encodeURIComponent(avatar!)}`}
        alt={label}
        className="rounded-full w-8 h-8 object-cover"
        onError={() => setLoadError(true)}
      />
    );
  }
  return (
    <div className="bg-gray-200 text-gray-600 rounded-full w-8 h-8 flex items-center justify-center">
      <User className="w-5 h-5" />
    </div>
  );
};

const AccountCard: React.FC<{
  account: AccountItem;
  onFollow?: (id: string | number) => void;
  onBookmark?: (id: string | number) => void;
}> = ({ account, onFollow, onBookmark }) => {
  const [bookmarked, setBookmarked] = useState<boolean>(!!account.isBookmarked);
  React.useEffect(() => {
    setBookmarked(!!account.isBookmarked);
  }, [account.isBookmarked]);
  const categoryColors: Record<string, string> = {
    'ビジネス': 'bg-primary text-white',
    'テクノロジー': 'bg-gray-500 text-white',
    'デザイン': 'bg-purple-500 text-white',
    'マーケティング': 'bg-blue-500 text-white',
    'ライフスタイル': 'bg-green-500 text-white',
    'エンターテイメント': 'bg-pink-500 text-white',
    'スポーツ': 'bg-orange-500 text-white',
    '教育': 'bg-indigo-500 text-white',
    '健康': 'bg-teal-500 text-white',
    'その他': 'bg-gray-400 text-white'
  };
  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-md p-5 flex flex-col justify-between transition h-full">
      {/* 上部：プロフィール */}
      <div>
        <div className="flex items-start space-x-3 mb-3">
          <AvatarOrInitial label={account.name} avatar={account.avatar} />
          <div className="flex flex-col">
            <span className="text-base font-semibold text-gray-900">{account.name}</span>
            <span className="text-sm text-gray-500 mb-2">{account.username}</span>
          </div>
        </div>

        {/* 中央：プロフィール見出し */}
        <div className="mb-1">
          <span className="text-xs font-medium text-gray-400 tracking-wide">プロフィール</span>
        </div>
        {/* 中央：説明テキスト */}
        <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed mb-3">
          {account.bio}
        </p>
      </div>

      {/* 下部：フォロワー数（上） + フォロー/お気に入り（同じ高さ） */}
      <div>
        <div className="mb-2">
          <span className="text-sm text-gray-500">{account.followers} フォロワー</span>
          <div className="mt-1">
            <span
              className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${categoryColors[account.category || 'その他']}`}
            >
              {account.category || 'その他'}
            </span>
          </div>
          <span className="block w-full border-b border-gray-300 mt-1" />
        </div>
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => {
              // フォロークリック時にプロフィールへ遷移（別タブ）
              const username = account.username?.replace(/^@/, '');
              const profileUrl = `https://www.threads.net/@${username}`;
              window.open(profileUrl, '_blank');
              onFollow?.(account.id);
            }}
            className="w-full h-10 bg-black text-white text-sm font-medium rounded-md hover:bg-gray-800 transition"
          >
            フォロー
          </Button>
          <button
            type="button"
            onClick={() => { setBookmarked((prev) => !prev); onBookmark?.(account.id); }}
            aria-label="bookmark"
            aria-pressed={bookmarked}
            className={
              `ml-3 h-10 w-10 flex items-center justify-center rounded-md border transition ` +
              (bookmarked
                ? 'bg-orange-500 border-orange-500 text-white'
                : 'border-gray-300 text-gray-400 hover:text-orange-500 hover:border-orange-500')
            }
          >
            <Bookmark className={`w-5 h-5 ${bookmarked ? 'text-white' : ''}`} />
          </button>
        </div>
      </div>
    </div>
  );
};

const AccountList: React.FC<AccountListProps> = ({ accounts = defaultAccounts, onFollow, onBookmark }) => {
  return (
    <div className="bg-gray-50">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-6">
        {accounts.slice(0, 20).map((acc) => (
          <div key={acc.id} className="h-full">
            <AccountCard account={acc} onFollow={onFollow} onBookmark={onBookmark} />
          </div>
        ))}
      </div>
    </div>
  );
};

export default AccountList;