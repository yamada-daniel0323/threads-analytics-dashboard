import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      search = '',
      status = '',
      category = '',
      page = '1',
      limit = '20',
      sort = 'createdAt'
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // 検索条件の構築
    const where: any = {};

    // 検索クエリ（アカウント名・表示名・bio）
    if (search) {
      where.OR = [
        { username: { contains: search as string, mode: 'insensitive' } },
        { displayName: { contains: search as string, mode: 'insensitive' } },
        { bio: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    // ステータスフィルタ
    if (status && status !== '') {
      where.status = status;
    }

    // カテゴリフィルタ
    if (category && category !== '') {
      where.category = category;
    }

    // ソート条件
    const orderBy: any = {};
    if (sort === 'createdAt') {
      orderBy.createdAt = 'desc';
    } else if (sort === 'followers') {
      orderBy.followers = 'desc';
    } else if (sort === 'engagementRate') {
      orderBy.engagementRate = 'desc';
    } else {
      orderBy.createdAt = 'desc';
    }

    // データ取得
   const [accountsRaw, totalCount, categories, statuses] = await Promise.all([
      prisma.threadsProfile.findMany({
        where,
        orderBy,
        skip,
        take: limitNum,
        select: {
          id: true,
          username: true,
          displayName: true,
          bio: true,
          url: true,
          category: true,
          followers: true,
          following: true,
          engagementRate: true,
          lastPostDate: true,
          updatedAt: true,
          status: true,
          priority: true,
          createdAt: true,
          avatar: true
        },
      }),
     prisma.threadsProfile.count({ where }),
     // カテゴリ一覧を取得
      prisma.threadsProfile.findMany({
        select: { category: true },
        distinct: ['category'],
        where: { category: { not: null } }
      }),
      // ステータス一覧を取得
      prisma.threadsProfile.findMany({
        select: { status: true },
        distinct: ['status']
      })
    ]);

    // BigIntを文字列に変換し、要件に合わせてデータを変換
    const accounts = accountsRaw.map(account => ({
      id: account.id,
      name: account.displayName || account.username,
      username: account.username,
      bio: account.bio || '',
      avatar: account.avatar || '',
      email: account.url, // URLをemailフィールドとして使用
      category: account.category || 'その他',
      followers: account.followers ? parseInt(account.followers.toString()) : 0,
      following: account.following ? parseInt(account.following.toString()) : 0,
      er: account.engagementRate || 0,
      lastPostAt: account.lastPostDate ? account.lastPostDate.toISOString() : account.updatedAt.toISOString(),
      status: account.status === 'PUBLISHED' ? 'published' : 'hidden',
      priority: account.priority === "high" ? 'high' : 'normal',
      featured: account.priority === "high",
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString()
    }));

    // カテゴリとステータスのリストを作成
    const categoryList = categories
      .map(c => c.category)
      .filter(c => c !== null)
      .sort();
    
    const statusList = statuses
      .map(s => s.status)
      .filter(s => s !== null);

    return res.status(200).json({
      accounts,
      categories: categoryList,
      statuses: statusList,
      total: totalCount,
      page: pageNum,
      limit: limitNum
    });
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}