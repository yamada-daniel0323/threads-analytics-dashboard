import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface CollectionHistoryItem {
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
}

interface CollectionHistoryResponse {
  success: boolean;
  data?: {
    items: CollectionHistoryItem[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    summary: {
      totalExecutions: number;
      successfulExecutions: number;
      failedExecutions: number;
      totalAccountsCollected: number;
      avgExecutionTime: number;
      successRate: number;
    };
  };
  error?: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<CollectionHistoryResponse>) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const {
      page = '1',
      limit = '20',
      keywordId,
      status,
      startDate,
      endDate,
      sortBy = 'startTime',
      sortOrder = 'desc'
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // フィルター条件の構築
    const where: any = {};

    if (keywordId) {
      where.keywordId = parseInt(keywordId as string);
    }

    if (status) {
      where.status = status.toString().toUpperCase();
    }

    if (startDate || endDate) {
      where.startTime = {};
      if (startDate) {
        where.startTime.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.startTime.lte = new Date(endDate as string);
      }
    }

    // ソート条件の構築
    const orderBy: any = {};
    orderBy[sortBy as string] = sortOrder;

    const [historyItems, total] = await Promise.all([
      prisma.collectionHistory.findMany({
        where,
        orderBy,
        skip,
        take: limitNum,
        include: {
          keywordRef: {
            select: {
              keyword: true
            }
          }
        }
      }),
      prisma.collectionHistory.count({ where })
    ]);

    // レスポンス形式に変換
    const formattedHistory: CollectionHistoryItem[] = historyItems.map(item => ({
      id: item.id,
      jobId: item.jobId || '',
      keywordId: item.keywordId || 0,
      keyword: item.keywordRef?.keyword || item.keyword,
      status: item.status.toLowerCase() as 'completed' | 'failed' | 'stopped' | 'pending',
      startTime: item.startTime.toISOString(),
      endTime: item.endTime?.toISOString() || '',
      duration: item.duration ? Math.round(item.duration / 1000) : 0, // ミリ秒を秒に変換
      accountsCollected: item.accountsCollected,
      errorMessage: item.errorMessage || undefined,
      executionType: item.executionType as 'scheduled' | 'manual' | 'immediate',
      priority: item.priority as 'high' | 'normal' | 'low'
    }));

    const pagination = {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum)
    };

    // 統計情報を計算
    const summary = await getCollectionSummary(where);

    res.status(200).json({
      success: true,
      data: {
        items: formattedHistory,
        pagination,
        summary
      }
    });

  } catch (error) {
    console.error('Collection history API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function getCollectionSummary(where: any) {
  const [
    totalExecutions,
    successfulExecutions,
    failedExecutions,
    totalAccountsCollected,
    avgDuration
  ] = await Promise.all([
    // 総実行回数
    prisma.collectionHistory.count({ where }),
    
    // 成功回数
    prisma.collectionHistory.count({
      where: {
        ...where,
        status: 'COMPLETED'
      }
    }),
    
    // 失敗回数
    prisma.collectionHistory.count({
      where: {
        ...where,
        status: 'FAILED'
      }
    }),
    
    // 総収集アカウント数
    prisma.collectionHistory.aggregate({
      where,
      _sum: {
        accountsCollected: true
      }
    }),
    
    // 平均実行時間
    prisma.collectionHistory.aggregate({
      where: {
        ...where,
        duration: {
          not: null
        }
      },
      _avg: {
        duration: true
      }
    })
  ]);

  const successRate = totalExecutions > 0 ? (successfulExecutions / totalExecutions) * 100 : 0;
  const avgExecutionTime = avgDuration._avg.duration ? Math.round(avgDuration._avg.duration / 1000) : 0;

  return {
    totalExecutions,
    successfulExecutions,
    failedExecutions,
    totalAccountsCollected: totalAccountsCollected._sum.accountsCollected || 0,
    avgExecutionTime,
    successRate: Math.round(successRate * 100) / 100
  };
}