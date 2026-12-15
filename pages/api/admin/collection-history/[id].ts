import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface CollectionHistoryDetail {
  id: string;
  jobId: string;
  keywordId: number;
  keyword: string;
  status: 'completed' | 'failed' | 'stopped' | 'pending';
  startTime: string;
  endTime: string;
  duration: number;
  accountsCollected: number;
  errorMessage?: string;
  executionType: 'scheduled' | 'manual' | 'immediate';
  priority: 'high' | 'normal' | 'low';
  collectedProfiles: Array<{
    id: string;
    username: string;
    url: string;
    followers: string;
    recentPosts: number;
    avgLikes: number;
    hasQuoteTweets: boolean;
    hasReplies: boolean;
    category?: string;
    createdAt: string;
  }>;
}

interface ApiResponse {
  success: boolean;
  data?: CollectionHistoryDetail;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ApiResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed'
    });
  }

  try {
    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Collection history ID is required'
      });
    }

    // 収集経歴の詳細を取得
    const collectionHistory = await prisma.collectionHistory.findUnique({
      where: { id },
      include: {
        keywordRef: {
          select: {
            keyword: true
          }
        }
      }
    });

    if (!collectionHistory) {
      return res.status(404).json({
        success: false,
        error: 'Collection history not found'
      });
    }

    // キーワードに紐づく投稿からプロフィールを特定（履歴は検索キーワード基準）
    let collectedProfiles: any[] = [];

    if (collectionHistory.jobId) {
      const startTime = new Date(collectionHistory.startTime.getTime());
      const endTime = collectionHistory.endTime
        ? new Date(collectionHistory.endTime.getTime())
        : new Date(collectionHistory.startTime.getTime() + 60 * 60 * 1000);

      const keywordId = collectionHistory.keywordId || null;

      if (keywordId) {
        // 該当キーワードの投稿（実行時間帯）から著者ユーザー名を抽出
        const posts = await prisma.post.findMany({
          where: {
            keywordId,
            createdAt: {
              gte: startTime,
              lte: endTime
            }
          },
          select: { author: true }
        });

        const authorUsernames = Array.from(new Set(posts.map(p => p.author).filter(Boolean)));

        if (authorUsernames.length > 0) {
          collectedProfiles = await prisma.threadsProfile.findMany({
            where: { username: { in: authorUsernames } },
            orderBy: { createdAt: 'desc' }
          });
        } else {
          // フォールバック：時間帯のみで新規作成プロフィールを表示（カテゴリ条件は適用しない）
          collectedProfiles = await prisma.threadsProfile.findMany({
            where: {
              createdAt: {
                gte: startTime,
                lte: endTime
              }
            },
            orderBy: { createdAt: 'desc' }
          });
        }
      } else {
        // キーワードIDが無い場合は時間帯のみで表示
        collectedProfiles = await prisma.threadsProfile.findMany({
          where: {
            createdAt: {
              gte: startTime,
              lte: endTime
            }
          },
          orderBy: { createdAt: 'desc' }
        });
      }
    }

    // レスポンスデータの構築
    const responseData: CollectionHistoryDetail = {
      id: collectionHistory.id,
      jobId: collectionHistory.jobId || '',
      keywordId: collectionHistory.keywordId || 0,
      keyword: collectionHistory.keyword,
      status: mapStatus(collectionHistory.status),
      startTime: collectionHistory.startTime.toISOString(),
      endTime: collectionHistory.endTime?.toISOString() || '',
      duration: collectionHistory.duration || 0,
      accountsCollected: collectionHistory.accountsCollected,
      errorMessage: collectionHistory.errorMessage || undefined,
      executionType: collectionHistory.executionType as 'scheduled' | 'manual' | 'immediate',
      priority: collectionHistory.priority as 'high' | 'normal' | 'low',
      collectedProfiles: collectedProfiles.map(profile => ({
        id: profile.id,
        username: profile.username,
        url: profile.url,
        followers: profile.followers.toString(),
        recentPosts: profile.recentPosts,
        avgLikes: profile.avgLikes,
        hasQuoteTweets: profile.hasQuoteTweets,
        hasReplies: profile.hasReplies,
        category: profile.category || undefined,
        createdAt: profile.createdAt.toISOString()
      }))
    };

    return res.status(200).json({
      success: true,
      data: responseData
    });

  } catch (error) {
    console.error('Error fetching collection history detail:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error'
    });
  } finally {
    await prisma.$disconnect();
  }
}

function mapStatus(status: string): 'completed' | 'failed' | 'stopped' | 'pending' {
  switch (status) {
    case 'COMPLETED':
      return 'completed';
    case 'FAILED':
      return 'failed';
    case 'STOPPED':
      return 'stopped';
    case 'PENDING':
      return 'pending';
    default:
      return 'pending';
  }
}