import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface ThreadsProfile {
  username: string;
  url: string;
  followers: string;
  recentPosts: number;
  avgLikes: number;
  hasQuoteTweets: boolean;
  hasReplies: boolean;
  category?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ThreadsProfile[] | { error: string }>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // クエリパラメータを取得
    const minFollowers = req.query.minFollowers ? parseInt(req.query.minFollowers as string) : undefined;
    const minLikes = req.query.minLikes ? parseFloat(req.query.minLikes as string) : undefined;
    const hasQuoteTweets = req.query.hasQuoteTweets === 'true' ? true : undefined;
    const hasReplies = req.query.hasReplies === 'true' ? true : undefined;

    // Prismaでデータベースからプロファイルを取得
    const profiles = await prisma.threadsProfile.findMany({
      where: {
        ...(minFollowers && { followers: { gte: minFollowers } }),
        ...(minLikes && { avgLikes: { gte: minLikes } }),
        ...(hasQuoteTweets !== undefined && { hasQuoteTweets }),
        ...(hasReplies !== undefined && { hasReplies }),
      },
      select: {
        username: true,
        url: true,
        followers: true,
        recentPosts: true,
        avgLikes: true,
        hasQuoteTweets: true,
        hasReplies: true,
        category: true,
      },
      orderBy: {
        followers: 'desc',
      },
    });

    // BigIntを文字列に変換
    const serializedProfiles = profiles.map((profile: any) => ({
      ...profile,
      followers: profile.followers.toString(),
    }));

    res.status(200).json(serializedProfiles);
  } catch (error) {
    console.error('Error fetching profiles from database:', error);
    res.status(500).json({ error: 'Failed to load profiles data' });
  }
}