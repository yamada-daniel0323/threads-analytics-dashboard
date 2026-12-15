const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const sampleAccounts = [
  {
    username: 'tech_guru_2024',
    url: 'https://threads.net/@tech_guru_2024',
    displayName: 'テックグル',
    avatar: '💻',
    bio: 'テクノロジーの最新情報をお届けします。プログラミング、AI、Web開発について発信中。',
    followers: 15420,
    following: 892,
    engagementRate: 4.2,
    status: 'PUBLISHED',
    priority: true,
    category: 'テクノロジー',
    lastPostDate: new Date('2024-01-15'),
  },
  {
    username: 'lifestyle_maven',
    url: 'https://threads.net/@lifestyle_maven',
    displayName: 'ライフスタイルマガジン',
    avatar: '✨',
    bio: '毎日をもっと豊かに。ライフスタイル、インテリア、美容について発信しています。',
    followers: 8750,
    following: 1205,
    engagementRate: 3.8,
    status: 'PUBLISHED',
    priority: false,
    category: 'ライフスタイル',
    lastPostDate: new Date('2024-01-14'),
  },
  {
    username: 'foodie_explorer',
    url: 'https://threads.net/@foodie_explorer',
    displayName: 'グルメエクスプローラー',
    avatar: '🍜',
    bio: '美味しいものを求めて日本全国を旅しています。グルメ情報、レストランレビューをお届け。',
    followers: 12300,
    following: 567,
    engagementRate: 5.1,
    status: 'PUBLISHED',
    priority: true,
    category: 'グルメ',
    lastPostDate: new Date('2024-01-13'),
  },
  {
    username: 'fitness_coach_yuki',
    url: 'https://threads.net/@fitness_coach_yuki',
    displayName: 'フィットネスコーチYuki',
    avatar: '💪',
    bio: 'パーソナルトレーナー。健康的な体作りをサポートします。筋トレ、ダイエット、栄養について。',
    followers: 9850,
    following: 423,
    engagementRate: 6.2,
    status: 'PUBLISHED',
    priority: false,
    category: 'フィットネス',
    lastPostDate: new Date('2024-01-12'),
  },
  {
    username: 'travel_wanderer',
    url: 'https://threads.net/@travel_wanderer',
    displayName: 'トラベルワンダラー',
    avatar: '🌍',
    bio: '世界中を旅する旅行ブロガー。絶景スポット、現地グルメ、旅のコツをシェアします。',
    followers: 18900,
    following: 1340,
    engagementRate: 4.7,
    status: 'DRAFT',
    priority: true,
    category: '旅行',
    lastPostDate: new Date('2024-01-10'),
  },
  {
    username: 'minimalist_life',
    url: 'https://threads.net/@minimalist_life',
    displayName: 'ミニマリストライフ',
    avatar: '🏠',
    bio: 'シンプルで豊かな暮らしを提案。断捨離、整理整頓、ミニマルライフのコツをお伝えします。',
    followers: 6420,
    following: 289,
    engagementRate: 3.5,
    status: 'HIDDEN',
    priority: false,
    category: 'ライフスタイル',
    lastPostDate: new Date('2024-01-08'),
  },
  {
    username: 'ai_researcher',
    url: 'https://threads.net/@ai_researcher',
    displayName: 'AI研究者',
    avatar: '🤖',
    bio: 'AI・機械学習の研究者。最新の研究成果、技術動向、実用化事例について解説します。',
    followers: 11200,
    following: 756,
    engagementRate: 4.9,
    status: 'PUBLISHED',
    priority: true,
    category: 'テクノロジー',
    lastPostDate: new Date('2024-01-11'),
  },
  {
    username: 'coffee_master',
    url: 'https://threads.net/@coffee_master',
    displayName: 'コーヒーマスター',
    avatar: '☕',
    bio: 'コーヒー愛好家。豆の選び方、淹れ方、カフェ巡りなど、コーヒーの魅力をお届けします。',
    followers: 7890,
    following: 445,
    engagementRate: 4.1,
    status: 'PUBLISHED',
    priority: false,
    category: 'グルメ',
    lastPostDate: new Date('2024-01-09'),
  },
  {
    username: 'yoga_instructor_mai',
    url: 'https://threads.net/@yoga_instructor_mai',
    displayName: 'ヨガインストラクターMai',
    avatar: '🧘‍♀️',
    bio: 'ヨガインストラクター。心と体の健康をサポート。ヨガポーズ、瞑想、マインドフルネスについて。',
    followers: 5670,
    following: 312,
    engagementRate: 5.8,
    status: 'DRAFT',
    priority: false,
    category: 'フィットネス',
    lastPostDate: new Date('2024-01-07'),
  },
  {
    username: 'startup_founder',
    url: 'https://threads.net/@startup_founder',
    displayName: 'スタートアップ創業者',
    avatar: '🚀',
    bio: 'スタートアップ経営者。起業、ビジネス戦略、チームビルディングについて実体験を共有。',
    followers: 13450,
    following: 1890,
    engagementRate: 3.9,
    status: 'PUBLISHED',
    priority: true,
    category: 'テクノロジー',
    lastPostDate: new Date('2024-01-06'),
  },
];

async function seedAccounts() {
  console.log('サンプルアカウントデータを追加中...');

  try {
    // 既存のThreadsProfileデータを削除
    await prisma.threadsProfile.deleteMany({});
    console.log('既存のThreadsProfileデータを削除しました');

    // サンプルデータを追加
    for (const account of sampleAccounts) {
      await prisma.threadsProfile.create({
        data: account,
      });
      console.log(`アカウント ${account.username} を追加しました`);
    }

    console.log(`${sampleAccounts.length}件のサンプルアカウントを追加しました`);
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

seedAccounts();