/**
 * 収集履歴の重複防止ユーティリティ
 */

import { PrismaClient, CollectionStatus } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * 重複チェック: 同じキーワード・実行タイプ・時間帯での実行を防ぐ
 */
export async function checkDuplicateExecution(
  keyword: string,
  executionType: string,
  startTime: Date,
  toleranceMinutes: number = 5
): Promise<boolean> {
  try {
    // 指定時間の前後5分以内に同じキーワード・実行タイプの履歴があるかチェック
    const toleranceMs = toleranceMinutes * 60 * 1000;
    const startRange = new Date(startTime.getTime() - toleranceMs);
    const endRange = new Date(startTime.getTime() + toleranceMs);

    const existingHistory = await prisma.collectionHistory.findFirst({
      where: {
        keyword: keyword,
        executionType: executionType,
        startTime: {
          gte: startRange,
          lte: endRange
        }
      }
    });

    return existingHistory !== null;
  } catch (error) {
    console.error('重複チェックエラー:', error);
    return false; // エラー時は重複なしとして処理を続行
  }
}

/**
 * 安全な収集履歴作成（重複防止付き）
 */
export async function createCollectionHistorySafe(data: {
  keyword: string;
  keywordId?: number;
  jobId?: string;
  executionType?: string;
  status?: string;
  startTime?: Date;
  endTime?: Date;
  duration?: number;
  accountsCollected?: number;
  errorMessage?: string;
  priority?: string;
}) {
  try {
    const startTime = data.startTime || new Date();
    const executionType = data.executionType || 'manual';

    // 重複チェック
    const isDuplicate = await checkDuplicateExecution(
      data.keyword,
      executionType,
      startTime
    );

    if (isDuplicate) {
      console.log(`重複実行を検出: キーワード="${data.keyword}", 実行タイプ="${executionType}"`);
      return {
        success: false,
        error: 'DUPLICATE_EXECUTION',
        message: '同じキーワードの実行が既に進行中または最近完了しています'
      };
    }

    // 重複がない場合は作成
    const collectionHistory = await prisma.collectionHistory.create({
      data: {
        keyword: data.keyword,
        keywordId: data.keywordId,
        jobId: data.jobId,
        executionType: executionType,
        status: (data.status as CollectionStatus) || CollectionStatus.PENDING,
        startTime: startTime,
        endTime: data.endTime,
        duration: data.duration,
        accountsCollected: data.accountsCollected || 0,
        errorMessage: data.errorMessage,
        priority: data.priority || 'normal'
      }
    });

    return {
      success: true,
      data: collectionHistory
    };
  } catch (error) {
    console.error('収集履歴作成エラー:', error);
    
    // Prismaのユニーク制約エラーの場合
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
      return {
        success: false,
        error: 'UNIQUE_CONSTRAINT_VIOLATION',
        message: '重複する収集履歴の作成が試行されました'
      };
    }

    return {
      success: false,
      error: 'DATABASE_ERROR',
      message: error instanceof Error ? error.message : String(error)
    };
  }
}

/**
 * 実行中のジョブをチェック
 */
export async function getRunningJobs(keywordId?: number): Promise<any[]> {
  try {
    const where: any = {
      status: {
        in: ['PENDING', 'RUNNING', 'IN_PROGRESS']
      }
    };

    if (keywordId) {
      where.keywordId = keywordId;
    }

    const runningJobs = await prisma.collectionHistory.findMany({
      where,
      include: {
        keywordRef: true
      },
      orderBy: {
        startTime: 'desc'
      }
    });

    return runningJobs;
  } catch (error) {
    console.error('実行中ジョブ取得エラー:', error);
    return [];
  }
}