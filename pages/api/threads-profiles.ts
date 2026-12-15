import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const {
      keyword = '',
      categories = '',
      minFollowers = '0',
      maxFollowers = '999999999',
      sortBy = 'followers',
      page = '1',
      limit = '12',
      userId = '' // ユーザーIDを追加
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // カテゴリフィルターの処理
    const categoryArray = categories ? (categories as string).split(',').filter(Boolean) : [];

    // 検索条件の構築
    const where: any = {
      status: 'PUBLISHED', // 公開されているプロファイルのみ
      followers: {
        gte: parseInt(minFollowers as string),
        lte: parseInt(maxFollowers as string)
      }
    };

    // キーワード検索
    if (keyword) {
      where.OR = [
        { username: { contains: keyword as string, mode: 'insensitive' } },
        { displayName: { contains: keyword as string, mode: 'insensitive' } },
        { bio: { contains: keyword as string, mode: 'insensitive' } }
      ];
    }

    // カテゴリフィルター
    if (categoryArray.length > 0) {
      where.category = { in: categoryArray };
    }

    // ソート条件の設定
    let orderBy: any = {};
    switch (sortBy) {
      case 'followers':
        orderBy = { followers: 'desc' };
        break;
      case 'engagement':
        orderBy = { engagementRate: 'desc' };
        break;
      case 'recent':
        orderBy = { lastPostDate: 'desc' };
        break;
      case 'name':
        orderBy = { displayName: 'asc' };
        break;
      default:
        orderBy = { followers: 'desc' };
    }

    // データ取得
    const [profiles, totalCount, userFavorites] = await Promise.all([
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
          category: true,
          lastPostDate: true,
          createdAt: true,
          updatedAt: true
        }
      }),
      prisma.threadsProfile.count({ where }),
      userId ? prisma.userFavorite.findMany({
        where: {
          userId: userId as string
        },
        select: {
          profileId: true
        }
      }) : Promise.resolve([])
    ]);

    // お気に入りのプロファイルIDセットを作成
    const favoriteProfileIds = new Set(userFavorites.map(fav => fav.profileId));

    // レスポンス形式の調整
    const formattedProfiles = profiles.map(profile => ({
      id: profile.id,
      name: profile.displayName || profile.username,
      username: profile.username,
      title: profile.category || 'その他',
      bio: profile.bio || '',
      followers: Number(profile.followers),
      following: Number(profile.following),
      category: profile.category || 'その他',
      avatar: profile.avatar,
      url: profile.url,
      recentPosts: profile.recentPosts,
      avgLikes: profile.avgLikes,
      engagementRate: profile.engagementRate,
      lastPostDate: profile.lastPostDate,
      isBookmarked: favoriteProfileIds.has(profile.id)
    }));

    const totalPages = Math.ceil(totalCount / limitNum);

    res.status(200).json({
      profiles: formattedProfiles,
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalCount,
        hasNext: pageNum < totalPages,
        hasPrev: pageNum > 1
      }
    });

  } catch (error) {
    console.error('Error fetching threads profiles:', error);
    res.status(500).json({ 
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error : undefined
    });
  } finally {
    await prisma.$disconnect();
  }
}