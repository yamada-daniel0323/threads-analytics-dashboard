import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../src/lib/prisma';

export interface DashboardData {
  recentJobs: {
    id: string;
    keyword: string;
    status: 'COMPLETED' | 'FAILED' | 'STOPPED' | 'PENDING' | 'RUNNING';
    startTime: string;
    endTime?: string;
    accountsCollected: number;
    duration?: number;
  }[];
  newUsers: {
    id: string;
    username: string;
    followers: string;
    category?: string;
    createdAt: string;
  }[];
  topCategories: {
    category: string;
    count: number;
    percentage: number;
  }[];
  quickStats: {
    totalProfiles: number;
    totalKeywords: number;
    activeJobs: number;
    todayCollections: number;
  };
  // 追加の統計情報
  userStats?: {
    totalUsers: number;
    paidUsers: number;
    trialUsers: number;
    weeklyNewUsers: number;
  };
  profileStats?: {
    totalProfiles: number;
    publicProfiles: number;
    weeklyCollections: number;
  };
  systemStats?: {
    successRate: number;
    totalJobs: number;
    successfulJobs: number;
    runningJobs: number;
  };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<DashboardData | { error: string }>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // 最近の収集ジョブ（最新5件）
    const recentJobs = await prisma.collectionHistory.findMany({
      take: 5,
      orderBy: { startTime: 'desc' }
    });

    // 新規ユーザー（直近5日・最新5件）: アプリのユーザーを対象
    const nowForUsers = new Date();
    const fiveDaysAgo = new Date(nowForUsers.getTime() - 5 * 24 * 60 * 60 * 1000);
    const newUsersRaw = await prisma.user.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      where: {
        createdAt: { gte: fiveDaysAgo }
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true
      }
    });

    // 人気カテゴリトップ5
    const categoryStats = await prisma.threadsProfile.groupBy({
      by: ['category'],
      _count: {
        category: true
      },
      where: {
        category: {
          not: null
        }
      },
      orderBy: {
        _count: {
          category: 'desc'
        }
      },
      take: 5
    });

    const totalProfilesWithCategory = await prisma.threadsProfile.count({
      where: {
        category: {
          not: null
        }
      }
    });

    // 日付計算
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // 最適化されたクエリ - 統合して実行
    const [
      profileStats,
      userStats,
      collectionStats,
      totalKeywords
    ] = await Promise.all([
      // プロフィール統計を一度に取得
      prisma.threadsProfile.groupBy({
        by: ['status'],
        _count: { status: true }
      }),
      
      // ユーザー統計を一度に取得
      prisma.user.groupBy({
        by: ['role'],
        _count: { role: true },
        where: {
          OR: [
            { createdAt: { gte: weekStart } },
            { createdAt: { lt: weekStart } }
          ]
        }
      }),
      
      // コレクション統計を一度に取得
      prisma.collectionHistory.groupBy({
        by: ['status'],
        _count: { status: true },
        where: {
          OR: [
            { startTime: { gte: todayStart } },
            { createdAt: { gte: weekStart } },
            { status: 'RUNNING' },
            { status: 'COMPLETED' }
          ]
        }
      }),
      
      // キーワード数
      prisma.keyword.count()
    ]);

    // 統計データを処理
    const totalProfiles = profileStats.reduce((sum, stat) => sum + stat._count.status, 0);
    const publicProfiles = profileStats.find(stat => stat.status === 'PUBLISHED')?._count.status || 0;
    
    const totalUsers = userStats.reduce((sum, stat) => sum + stat._count.role, 0);
    const paidUsers = userStats.find(stat => stat.role === 'ADMIN')?._count.role || 0;
    const trialUsers = userStats.find(stat => stat.role === 'USER')?._count.role || 0;
    
    const totalJobs = collectionStats.reduce((sum, stat) => sum + stat._count.status, 0);
    const successfulJobs = collectionStats.find(stat => stat.status === 'COMPLETED')?._count.status || 0;
    const activeJobs = collectionStats.find(stat => stat.status === 'RUNNING')?._count.status || 0;
    
    // 簡略化された追加クエリ
    const [todayCollections, weeklyNewUsers, weeklyCollections] = await Promise.all([
      prisma.collectionHistory.count({
        where: { startTime: { gte: todayStart } }
      }),
      prisma.user.count({
        where: { createdAt: { gte: weekStart } }
      }),
      prisma.collectionHistory.count({
        where: { 
          createdAt: { gte: weekStart },
          status: 'COMPLETED'
        }
      })
    ]);

    const dashboardData: DashboardData = {
      recentJobs: recentJobs.map((job: any) => ({
        id: job.id,
        keyword: job.keyword,
        status: job.status,
        startTime: job.startTime.toISOString(),
        endTime: job.endTime?.toISOString(),
        accountsCollected: job.accountsCollected,
        duration: job.endTime ? Math.floor((job.endTime.getTime() - job.startTime.getTime()) / 1000) : undefined
      })),
      newUsers: newUsersRaw.map((user: any) => ({
        id: user.id,
        username: user.name || (user.email ? user.email.split('@')[0] : 'ユーザー'),
        followers: '0',
        // 役割から暫定的にバッジを決定（必要なら別フィールドに変更）
        category: user.role === 'ADMIN' ? 'paid' : 'trial',
        createdAt: user.createdAt.toISOString()
      })),
      topCategories: categoryStats.map((stat: any) => ({
        category: stat.category || 'その他',
        count: stat._count.category,
        percentage: Math.round((stat._count.category / totalProfilesWithCategory) * 100)
      })),
      quickStats: {
        totalProfiles,
        totalKeywords,
        activeJobs,
        todayCollections
      },
      userStats: {
        totalUsers,
        paidUsers,
        trialUsers,
        weeklyNewUsers
      },
      profileStats: {
        totalProfiles,
        publicProfiles,
        weeklyCollections
      },
      systemStats: {
        successRate: totalJobs > 0 ? Math.round((successfulJobs / totalJobs) * 100 * 100) / 100 : 0,
        totalJobs,
        successfulJobs,
        runningJobs: activeJobs
      }
    };

    res.status(200).json(dashboardData);
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    res.status(500).json({ error: 'Failed to load dashboard data' });
  }
}