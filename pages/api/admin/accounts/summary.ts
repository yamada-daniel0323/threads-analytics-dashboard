import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // 30日前の日付を計算
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // 各メトリクスを並行して取得
    const [totalAccounts, published, featured, newLast30Days] = await Promise.all([
      // 総アカウント数
      prisma.threadsProfile.count(),
      
      // 公開中のアカウント数
      prisma.threadsProfile.count({
        where: { status: 'PUBLISHED' }
      }),
      
      // 注目アカウント数（priorityがhighのもの）
      prisma.threadsProfile.count({
        where: { priority: 'high' }
      }),
      
      // 30日以内に追加されたアカウント数
      prisma.threadsProfile.count({
        where: {
          createdAt: {
            gte: thirtyDaysAgo
          }
        }
      })
    ]);

    const summary = {
      totalAccounts,
      published,
      featured,
      newLast30Days
    };

    return res.status(200).json(summary);
  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}