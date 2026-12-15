import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface PostItem {
  id: string;
  url: string;
  title: string | null;
  content: string;
  author: string;
  publishedAt: string;
  platform: string;
  metadata: any;
  createdAt: string;
}

interface PostsResponse {
  items: PostItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ApiResponse<PostsResponse>>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed'
    });
  }

  try {
    const { id } = req.query;
    const { page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    // 収集履歴を取得
    const collectionHistory = await prisma.collectionHistory.findUnique({
      where: { id: id as string }
    });

    if (!collectionHistory) {
      return res.status(404).json({
        success: false,
        error: 'Collection history not found'
      });
    }

    // 収集履歴のキーワードIDに関連する投稿データを取得
    const where: any = {};
    
    if (collectionHistory.keywordId) {
      where.keywordId = collectionHistory.keywordId;
    } else {
      // キーワードIDがない場合は、キーワード文字列で検索
      const keyword = await prisma.keyword.findFirst({
        where: { keyword: collectionHistory.keyword }
      });
      if (keyword) {
        where.keywordId = keyword.id;
      } else {
        // キーワードが見つからない場合は空の結果を返す
        return res.status(200).json({
          success: true,
          data: {
            items: [],
            pagination: {
              page: pageNum,
              limit: limitNum,
              total: 0,
              totalPages: 0
            }
          }
        });
      }
    }

    // 収集履歴の開始時間と終了時間の範囲内で投稿を絞り込み
    if (collectionHistory.startTime) {
      where.createdAt = {
        gte: collectionHistory.startTime
      };
      
      if (collectionHistory.endTime) {
        where.createdAt.lte = collectionHistory.endTime;
      }
    }

    // 総件数を取得
    const total = await prisma.post.count({ where });

    // 投稿データを取得
    const posts = await prisma.post.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { createdAt: 'desc' },
      include: {
        keyword: true
      }
    });

    // レスポンス形式に変換
    const formattedPosts: PostItem[] = posts.map(post => ({
      id: post.id,
      url: post.url,
      title: post.title,
      content: post.content,
      author: post.author,
      publishedAt: post.publishedAt.toISOString(),
      platform: post.platform,
      metadata: post.metadata,
      createdAt: post.createdAt.toISOString()
    }));

    const pagination = {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum)
    };

    res.status(200).json({
      success: true,
      data: {
        items: formattedPosts,
        pagination
      }
    });

  } catch (error) {
    console.error('Collection history posts API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  } finally {
    await prisma.$disconnect();
  }
}