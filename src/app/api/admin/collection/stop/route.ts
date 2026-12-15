import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// POST - データ収集停止
export async function POST() {
  try {
    // 実行中のスクレイピングジョブを停止
    const runningJobs = await prisma.scrapingJob.updateMany({
      where: {
        status: 'RUNNING'
      },
      data: {
        status: 'FAILED',
        completedAt: new Date(),
        errorMessage: 'ユーザーによって停止されました'
      }
    });

    // 実行中の収集履歴を停止
    const runningCollections = await prisma.collectionHistory.updateMany({
      where: {
        status: 'RUNNING'
      },
      data: {
        status: 'STOPPED',
        endTime: new Date(),
        errorMessage: 'ユーザーによって停止されました'
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        stoppedJobs: runningJobs.count,
        stoppedCollections: runningCollections.count,
        message: 'データ収集を停止しました'
      }
    });
  } catch (error) {
    console.error('Collection stop error:', error);
    return NextResponse.json(
      { success: false, error: 'データ収集の停止に失敗しました' },
      { status: 500 }
    );
  }
}