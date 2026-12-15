import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient, ProfileStatus } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    switch (req.method) {
      case 'GET':
        return await getAccounts(req, res);
      case 'POST':
        return await createAccount(req, res);
      default:
        res.setHeader('Allow', ['GET', 'POST']);
        return res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}

async function getAccounts(req: NextApiRequest, res: NextApiResponse) {
  const {
    search = '',
    status = 'all',
    category = 'all',
    page = '1',
    limit = '10',
    sortBy = 'createdAt',
    sortOrder = 'desc',
    filter
  } = req.query;

  const pageNum = parseInt(page as string);
  const limitNum = parseInt(limit as string);
  const skip = (pageNum - 1) * limitNum;

  // 検索条件の構築
  const where: any = {};

  // 検索クエリ
  if (search) {
    where.OR = [
      { username: { contains: search as string, mode: 'insensitive' } },
      { displayName: { contains: search as string, mode: 'insensitive' } },
      { bio: { contains: search as string, mode: 'insensitive' } }
    ];
  }

  // フィルター別の処理
  if (filter === 'active') {
    // 7日以内に投稿があるアカウント
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    where.lastPostDate = {
      gte: sevenDaysAgo
    };
  } else if (status !== 'all') {
    // ステータスフィルタ
    where.status = status as ProfileStatus;
  }

  // カテゴリフィルタ
  if (category !== 'all') {
    where.category = category as string;
  }

  // ソート条件
  const orderBy: any = {};
  orderBy[sortBy as string] = sortOrder as string;

  try {
    // データ取得
    const [accountsRaw, totalCount, categoriesRaw, statusesRaw] = await Promise.all([
      prisma.threadsProfile.findMany({
        where,
        orderBy,
        skip,
        take: limitNum,
        select: {
          id: true,
          username: true,
          displayName: true,
          url: true,
          avatar: true,
          bio: true,
          followers: true,
          following: true,
          recentPosts: true,
          avgLikes: true,
          engagementRate: true,
          hasQuoteTweets: true,
          hasReplies: true,
          category: true,
          status: true,
          priority: true,
          lastPostDate: true,
          createdAt: true,
          updatedAt: true
        }
      }),
      prisma.threadsProfile.count({ where }),
      prisma.threadsProfile.findMany({
        select: { category: true },
        distinct: ['category'],
        where: { category: { not: null } }
      }),
      prisma.threadsProfile.findMany({
        select: { status: true },
        distinct: ['status']
      })
    ]);

    // デバッグ: データベースから取得したデータを確認
    console.log('=== API Debug: Raw data from database ===');
    console.log('Total accounts found:', accountsRaw.length);
    if (accountsRaw.length > 0) {
      console.log('First account raw data:', accountsRaw[0]);
      // 特定のアカウントをチェック
      const testAccount = accountsRaw.find(acc => acc.username === 'all_in_ethereum' || acc.username === 'noji_btc');
      if (testAccount) {
        console.log('Test account data:', testAccount);
        console.log('Test account displayName:', testAccount.displayName);
        console.log('Test account username:', testAccount.username);
      }
    }

    // BigIntを文字列に変換
    const accounts = accountsRaw.map(account => ({
      ...account,
      followers: account.followers ? account.followers.toString() : '0',
      following: account.following ? account.following.toString() : '0',
    }));

    // メトリクス計算
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [totalAccounts, publishedAccounts, priorityAccounts, recentAccounts, activeAccounts] = await Promise.all([
      prisma.threadsProfile.count(),
      prisma.threadsProfile.count({ where: { status: 'PUBLISHED' } }),
      prisma.threadsProfile.count({ where: { priority: 'high' } }),
      prisma.threadsProfile.count({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // 30日前
          }
        }
      }),
      prisma.threadsProfile.count({ where: { lastPostDate: { gte: sevenDaysAgo } } })
    ]);

    const metrics = {
      totalAccounts,
      publishedAccounts,
      priorityAccounts,
      recentAccounts,
      activeAccounts
    };

    // カテゴリとステータスの一覧を作成
    const categories = categoriesRaw.map(item => item.category).filter(Boolean);
    const statuses = statusesRaw.map(item => item.status);

    // デバッグ: 最終的なレスポンスデータを確認
    console.log('=== API Debug: Final response data ===');
    if (accounts.length > 0) {
      console.log('First account in response:', accounts[0]);
      const testAccount = accounts.find(acc => acc.username === 'all_in_ethereum' || acc.username === 'noji_btc');
      if (testAccount) {
        console.log('Test account in response:', testAccount);
      }
    }

    return res.status(200).json({
      accounts,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum)
      },
      metrics,
      categories,
      statuses
    });
  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Database error' });
  }
}

async function createAccount(req: NextApiRequest, res: NextApiResponse) {
  const {
    username,
    displayName,
    url,
    avatar,
    bio,
    followers = 0,
    following = 0,
    category,
    status = 'PUBLISHED',
    priority = 'normal',
    engagementRate = 0
  } = req.body;

  if (!username || !url) {
    return res.status(400).json({ error: 'Username and URL are required' });
  }

  try {
    const accountRaw = await prisma.threadsProfile.create({
      data: {
        username,
        displayName,
        url,
        avatar,
        bio,
        followers: BigInt(followers),
        following: BigInt(following),
        category,
        status: status as ProfileStatus,
        priority,
        engagementRate: parseFloat(engagementRate)
      }
    });

    // BigIntを文字列に変換
    const account = {
      ...accountRaw,
      followers: accountRaw.followers ? accountRaw.followers.toString() : '0',
      following: accountRaw.following ? accountRaw.following.toString() : '0',
    };

    return res.status(201).json(account);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Username already exists' });
    }
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Database error' });
  }
}