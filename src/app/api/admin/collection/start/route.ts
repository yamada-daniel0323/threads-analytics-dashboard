import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// POST - データ収集開始
export async function POST(request: NextRequest) {
  try {
    const { keywords } = await request.json();

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return NextResponse.json(
        { success: false, error: 'キーワードを指定してください' },
        { status: 400 }
      );
    }

    // 新しいスクレイピングジョブを作成
    const scrapingJob = await prisma.scrapingJob.create({
      data: {
        status: 'RUNNING'
      }
    });

    // 各キーワードに対して収集履歴を作成
    const collectionPromises = keywords.map(keyword =>
      prisma.collectionHistory.create({
        data: {
          keyword,
          status: 'RUNNING'
        }
      })
    );

    const collectionHistories = await Promise.all(collectionPromises);

    // 実際の収集処理をシミュレート（非同期）
    setTimeout(async () => {
      try {
        // スクレイピングジョブを完了状態に更新
        await prisma.scrapingJob.update({
          where: { id: scrapingJob.id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            profilesCount: Math.floor(Math.random() * 100) + 50
          }
        });

        // 各収集履歴を完了状態に更新
        const updatePromises = collectionHistories.map(history =>
          prisma.collectionHistory.update({
            where: { id: history.id },
            data: {
              status: 'COMPLETED',
              endTime: new Date(),
              accountsCollected: Math.floor(Math.random() * 50) + 10
            }
          })
        );

        await Promise.all(updatePromises);
      } catch (error) {
        console.error('Failed to complete collection:', error);
      }
    }, 5000);

    return NextResponse.json({
      success: true,
      data: {
        jobId: scrapingJob.id,
        message: 'データ収集を開始しました'
      }
    });
  } catch (error) {
    console.error('Collection start error:', error);
    return NextResponse.json(
      { success: false, error: 'データ収集の開始に失敗しました' },
      { status: 500 }
    );
  }
}