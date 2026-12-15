import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { period = '7d' } = req.query;

    // 期間の計算
    const now = new Date();
    let startDate = new Date();
    
    switch (period) {
      case '1d':
        startDate.setDate(now.getDate() - 1);
        break;
      case '7d':
        startDate.setDate(now.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(now.getDate() - 30);
        break;
      default:
        startDate.setDate(now.getDate() - 7);
    }

    // 基本統計の取得
    const [
      totalKeywords,
      activeKeywords,
      totalAccountsCollected,
      todayNewAccounts,
      totalJobsExecuted,
      successfulJobs,
      failedJobs,
      runningJobs
    ] = await Promise.all([
      // 総キーワード数
      prisma.keyword.count(),
      
      // アクティブキーワード数
      prisma.keyword.count({
        where: { isActive: true }
      }),
      
      // 総アカウント収集数
      prisma.threadsProfile.count(),
      
      // 今日の新規アカウント数
      prisma.threadsProfile.count({
        where: {
          createdAt: {
            gte: new Date(now.getFullYear(), now.getMonth(), now.getDate())
          }
        }
      }),

      // 総ジョブ実行数
      prisma.collectionHistory.count(),

      // 成功ジョブ数
      prisma.collectionHistory.count({
        where: { status: 'COMPLETED' }
      }),

      // 失敗ジョブ数
      prisma.collectionHistory.count({
        where: { status: 'FAILED' }
      }),

      // 実行中ジョブ数
      prisma.collectionHistory.count({
        where: { status: 'RUNNING' }
      })
    ]);

    // 日別統計の取得
    const dailyStats = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

      const [newAccounts, totalCollections, successfulJobs, failedJobs] = await Promise.all([
        prisma.threadsProfile.count({
          where: {
            createdAt: {
              gte: startOfDay,
              lt: endOfDay
            }
          }
        }),
        prisma.collectionHistory.count({
          where: {
            createdAt: {
              gte: startOfDay,
              lt: endOfDay
            }
          }
        }),
        prisma.collectionHistory.count({
          where: {
            createdAt: {
              gte: startOfDay,
              lt: endOfDay
            },
            status: 'COMPLETED'
          }
        }),
        prisma.collectionHistory.count({
          where: {
            createdAt: {
              gte: startOfDay,
              lt: endOfDay
            },
            status: 'FAILED'
          }
        })
      ]);

      dailyStats.push({
        date: startOfDay.toISOString().split('T')[0],
        newAccounts,
        totalCollections,
        successfulJobs,
        failedJobs
      });
    }

    // キーワード別統計の取得
    const keywordStats = await prisma.keyword.findMany({
      select: {
        id: true,
        keyword: true,
        totalCount: true,
        recentCount: true,
        lastExecution: true,
        status: true
      },
      orderBy: {
        totalCount: 'desc'
      },
      take: 10
    });

    // 平均収集時間の計算
    const avgCollectionTimeResult = await prisma.collectionHistory.aggregate({
      where: {
        duration: { not: null },
        status: 'COMPLETED'
      },
      _avg: {
        duration: true
      }
    });

    const avgCollectionTime = avgCollectionTimeResult._avg.duration ? 
      Math.round(avgCollectionTimeResult._avg.duration / 1000) : 0; // ミリ秒を秒に変換

    const successRate = totalJobsExecuted > 0 ? 
      Math.round((successfulJobs / totalJobsExecuted) * 100 * 100) / 100 : 0;

    const keywordStatsFormatted = keywordStats.map(keyword => ({
      keywordId: keyword.id,
      keyword: keyword.keyword,
      totalCollections: keyword.totalCount || 0,
      recentCollections: keyword.recentCount || 0,
      successRate: 95.5, // 仮の値、実際の計算が必要
      avgAccountsPerRun: Math.round((keyword.totalCount || 0) / Math.max(1, keyword.recentCount || 1)),
      lastExecution: keyword.lastExecution ? keyword.lastExecution.toISOString() : new Date().toISOString()
    }));

    const stats = {
      overview: {
        totalAccountsCollected,
        totalJobsExecuted,
        successfulJobs,
        failedJobs,
        activeKeywords,
        todayNewAccounts,
        runningJobs,
        avgCollectionTime,
        successRate
      },
      dailyStats,
      keywordStats: keywordStatsFormatted
    };

    res.status(200).json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Stats API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  } finally {
    await prisma.$disconnect();
  }
}