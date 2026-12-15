import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { method } = req;

  switch (method) {
    case 'GET':
      return handleGetFavorites(req, res);
    case 'POST':
      return handleAddFavorite(req, res);
    case 'DELETE':
      return handleRemoveFavorite(req, res);
    default:
      return res.status(405).json({ message: 'Method not allowed' });
  }
}

// ユーザーのマイリストを取得
async function handleGetFavorites(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { userId, page = '1', limit = '12' } = req.query;

    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // マイリストのプロファイルを取得
    const favorites = await prisma.userFavorite.findMany({
      where: {
        userId: userId as string
      },
      include: {
        profile: true
      },
      orderBy: {
        createdAt: 'desc'
      },
      skip,
      take: limitNum
    });

    // 総数を取得
    const totalCount = await prisma.userFavorite.count({
      where: {
        userId: userId as string
      }
    });

    const totalPages = Math.ceil(totalCount / limitNum);

    // レスポンス形式を統一
    const profiles = favorites.map(favorite => ({
      id: favorite.profile.id,
      name: favorite.profile.displayName || favorite.profile.username,
      username: favorite.profile.username,
      title: favorite.profile.displayName || '',
      bio: favorite.profile.bio || '',
      followers: Number(favorite.profile.followers),
      following: Number(favorite.profile.following),
      category: favorite.profile.category || 'その他',
      avatar: favorite.profile.avatar,
      url: favorite.profile.url,
      recentPosts: favorite.profile.recentPosts,
      avgLikes: favorite.profile.avgLikes,
      engagementRate: favorite.profile.engagementRate,
      lastPostDate: favorite.profile.lastPostDate?.toISOString(),
      isBookmarked: true,
      favoritedAt: favorite.createdAt.toISOString()
    }));

    return res.status(200).json({
      profiles,
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalCount,
        hasNext: pageNum < totalPages,
        hasPrev: pageNum > 1
      }
    });

  } catch (error) {
    console.error('Error fetching favorites:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

// マイリストにアカウントを追加
async function handleAddFavorite(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { userId, profileId } = req.body;

    if (!userId || !profileId) {
      return res.status(400).json({ message: 'User ID and Profile ID are required' });
    }

    // プロファイルが存在するかチェック
    const profile = await prisma.threadsProfile.findUnique({
      where: { id: profileId }
    });

    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    // 既にお気に入りに追加されているかチェック
    const existingFavorite = await prisma.userFavorite.findUnique({
      where: {
        userId_profileId: {
          userId,
          profileId
        }
      }
    });

    if (existingFavorite) {
      return res.status(409).json({ message: 'Profile already in favorites' });
    }

    // お気に入りに追加
    const favorite = await prisma.userFavorite.create({
      data: {
        userId,
        profileId
      },
      include: {
        profile: true
      }
    });

    return res.status(201).json({
      message: 'Profile added to favorites',
      favorite: {
        id: favorite.id,
        profileId: favorite.profileId,
        createdAt: favorite.createdAt.toISOString(),
        profile: {
          id: favorite.profile.id,
          name: favorite.profile.displayName || favorite.profile.username,
          username: favorite.profile.username,
          followers: Number(favorite.profile.followers),
          category: favorite.profile.category
        }
      }
    });

  } catch (error) {
    console.error('Error adding favorite:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

// マイリストからアカウントを削除
async function handleRemoveFavorite(req: NextApiRequest, res: NextApiResponse) {
  try {
    // DELETEでbodyが渡されない環境への対策として、body/Queryの両対応にする
    const bodyObj = typeof req.body === 'object' ? (req.body as any) : undefined;
    const userId = bodyObj?.userId ?? (typeof req.query.userId === 'string' ? (req.query.userId as string) : undefined);
    const profileId = bodyObj?.profileId ?? (typeof req.query.profileId === 'string' ? (req.query.profileId as string) : undefined);

    if (!userId || !profileId) {
      return res.status(400).json({ message: 'User ID and Profile ID are required' });
    }

    // お気に入りが存在するかチェック
    const existingFavorite = await prisma.userFavorite.findUnique({
      where: {
        userId_profileId: {
          userId,
          profileId
        }
      }
    });

    if (!existingFavorite) {
      return res.status(404).json({ message: 'Favorite not found' });
    }

    // お気に入りから削除
    await prisma.userFavorite.delete({
      where: {
        userId_profileId: {
          userId,
          profileId
        }
      }
    });

    return res.status(200).json({
      message: 'Profile removed from favorites'
    });

  } catch (error) {
    console.error('Error removing favorite:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}