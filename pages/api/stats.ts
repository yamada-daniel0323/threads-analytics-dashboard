import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface ThreadsStats {
  totalProfiles: number;
  totalFollowers: number;
  avgFollowers: number;
  totalPosts: number;
  avgPosts: number;
  totalLikes: number;
  avgLikes: number;
  profilesWithQuoteTweets: number;
  profilesWithReplies: number;
  topProfiles: {
    username: string;
    followers: number;
    avgLikes: number;
  }[];
  lastUpdated: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ThreadsStats | { error: string }>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // 基本統計情報を取得
    const totalProfiles = await prisma.threadsProfile.count();
    
    // 集計データを取得
    const aggregateData = await prisma.threadsProfile.aggregate({
      _sum: {
        followers: true,
        recentPosts: true,
        avgLikes: true,
      },
      _avg: {
        followers: true,
        recentPosts: true,
        avgLikes: true,
      },
    });

    // 条件付きカウント
    const profilesWithQuoteTweets = await prisma.threadsProfile.count({
      where: { hasQuoteTweets: true },
    });

    const profilesWithReplies = await prisma.threadsProfile.count({
      where: { hasReplies: true },
    });

    // トッププロフィール（フォロワー数上位5位）
    const topProfiles = await prisma.threadsProfile.findMany({
      select: {
        username: true,
        followers: true,
        avgLikes: true,
      },
      orderBy: {
        followers: 'desc',
      },
      take: 5,
    });

    // 最新の更新日時を取得
    const latestProfile = await prisma.threadsProfile.findFirst({
      select: { updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    });

    const result: ThreadsStats = {
      totalProfiles,
      totalFollowers: Number(aggregateData._sum.followers || 0),
      avgFollowers: Math.round(Number(aggregateData._avg.followers || 0)),
      totalPosts: aggregateData._sum.recentPosts || 0,
      avgPosts: Math.round((aggregateData._avg.recentPosts || 0) * 100) / 100,
      totalLikes: Math.round((aggregateData._sum.avgLikes || 0) * 100) / 100,
      avgLikes: Math.round((aggregateData._avg.avgLikes || 0) * 100) / 100,
      profilesWithQuoteTweets,
      profilesWithReplies,
      topProfiles: topProfiles.map((profile: any) => ({
        username: profile.username,
        followers: Number(profile.followers),
        avgLikes: profile.avgLikes,
      })),
      lastUpdated: latestProfile?.updatedAt.toISOString() || new Date().toISOString(),
    };

    res.status(200).json(result);
  } catch (error) {
    console.error('Error calculating stats from database:', error);
    res.status(500).json({ error: 'Failed to calculate statistics' });
  }
}