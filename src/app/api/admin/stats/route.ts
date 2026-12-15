import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// GET - 統計情報取得
export async function GET() {
  try {
    // 今日の日付を取得
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // 今日の統計データを取得
    let todayStats = await prisma.collectionStats.findFirst({
      where: {
        date: {
          gte: today,
          lt: tomorrow
        }
      }
    });

    // 今日のデータがない場合は計算して作成
    if (!todayStats) {
      // 新規アカウント数（今日作成されたプロフィール）
      const newAccounts = await prisma.threadsProfile.count({
        where: {
          createdAt: {
            gte: today,
            lt: tomorrow
          }
        }
      });

      // 処理中のタスク数
      const tasksProcessing = await prisma.scrapingJob.count({
        where: {
          status: 'RUNNING'
        }
      });

      // アクティブなプロフィール数
      const activeProfiles = await prisma.threadsProfile.count();

      // 成功率（完了したジョブ / 全ジョブ）
      const totalJobs = await prisma.scrapingJob.count();
      const completedJobs = await prisma.scrapingJob.count({
        where: {
          status: 'COMPLETED'
        }
      });
      const successRate = totalJobs > 0 ? (completedJobs / totalJobs) * 100 : 0;

      // 統計データを保存
      todayStats = await prisma.collectionStats.create({
        data: {
          date: today,
          newAccounts,
          tasksProcessing,
          activeProfiles,
          successRate
        }
      });
    }

    // 概要データを構築
    const overview = {
      newAccounts: todayStats.newAccounts,
      tasksProcessing: todayStats.tasksProcessing,
      activeProfiles: todayStats.activeProfiles,
      successRate: Math.round(todayStats.successRate * 100) / 100
    };

    return NextResponse.json({
      success: true,
      data: {
        overview
      }
    });
  } catch (error) {
    console.error('Stats fetch error:', error);
    return NextResponse.json(
      { success: false, error: '統計情報の取得に失敗しました' },
      { status: 500 }
    );
  }
}