/**
 * Prisma操作ユーティリティ関数
 * 
 * データベースの履歴記録とキーワード更新に関する
 * 共通操作を提供するユーティリティ関数群
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// 実行タイプの定義
export type ExecutionType = 'manual' | 'scheduled' | 'api';

// 実行ステータスの定義
export type ExecutionStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';

// キーワードステータスの定義
export type KeywordStatus = 'waiting' | 'running' | 'completed' | 'failed';

// 優先度の定義
export type Priority = 'high' | 'normal' | 'low';

/**
 * 履歴レコード作成のパラメータ
 */
export interface CreateHistoryParams {
  keywordId: number;
  keyword: string;
  status: ExecutionStatus;
  startTime: Date;
  endTime?: Date | null;
  accountsCollected?: number;
  errorMessage?: string | null;
  executionType: ExecutionType;
  priority?: Priority;
  duration?: number | null;
  jobId?: string | null;
}

/**
 * 履歴レコード更新のパラメータ
 */
export interface UpdateHistoryParams {
  status: ExecutionStatus;
  endTime?: Date;
  accountsCollected?: number;
  errorMessage?: string | null;
  duration?: number;
}

/**
 * キーワード更新のパラメータ
 */
export interface UpdateKeywordParams {
  status: KeywordStatus;
  lastExecution?: Date;
  recentCount?: number;
  totalCountIncrement?: number;
}

/**
 * 履歴レコードを作成
 */
export async function createCollectionHistory(params: CreateHistoryParams) {
  try {
    const historyRecord = await prisma.collectionHistory.create({
      data: {
        keywordId: params.keywordId,
        keyword: params.keyword,
        status: params.status,
        startTime: params.startTime,
        endTime: params.endTime || null,
        accountsCollected: params.accountsCollected || 0,
        errorMessage: params.errorMessage || null,
        executionType: params.executionType,
        priority: params.priority || 'normal',
        duration: params.duration || null,
        jobId: params.jobId || null,
      },
    });

    console.log(`Collection history created: ${historyRecord.id} for keyword: ${params.keyword}`);
    return historyRecord;
  } catch (error) {
    console.error('Failed to create collection history:', error);
    throw new Error(`Failed to create collection history: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * 履歴レコードを更新
 */
export async function updateCollectionHistory(historyId: string, params: UpdateHistoryParams) {
  try {
    // 既存の履歴レコードを取得
    const existingRecord = await prisma.collectionHistory.findUnique({
      where: { id: historyId },
    });

    if (!existingRecord) {
      throw new Error(`History record with ID ${historyId} not found`);
    }

    // 期間を計算（endTimeが提供された場合）
    let duration = params.duration;
    if (params.endTime && !duration) {
      duration = Math.round((params.endTime.getTime() - existingRecord.startTime.getTime()) / 1000);
    }

    const updatedRecord = await prisma.collectionHistory.update({
      where: { id: historyId },
      data: {
        status: params.status,
        endTime: params.endTime || new Date(),
        accountsCollected: params.accountsCollected ?? existingRecord.accountsCollected,
        errorMessage: params.errorMessage ?? existingRecord.errorMessage,
        duration: duration ?? existingRecord.duration,
      },
    });

    console.log(`Collection history updated: ${updatedRecord.id} - Status: ${params.status}`);
    return updatedRecord;
  } catch (error) {
    console.error('Failed to update collection history:', error);
    throw new Error(`Failed to update collection history: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * キーワードの状態を更新
 */
export async function updateKeywordStatus(keywordId: number, params: UpdateKeywordParams) {
  try {
    const updateData: any = {
      status: params.status,
      lastExecution: params.lastExecution || new Date(),
    };

    // recentCountの更新
    if (params.recentCount !== undefined) {
      updateData.recentCount = params.recentCount;
    }

    // totalCountの増分更新
    if (params.totalCountIncrement !== undefined && params.totalCountIncrement > 0) {
      updateData.totalCount = {
        increment: params.totalCountIncrement,
      };
    }

    const updatedKeyword = await prisma.keyword.update({
      where: { id: keywordId },
      data: updateData,
    });

    console.log(`Keyword updated: ${updatedKeyword.id} - ${updatedKeyword.keyword} - Status: ${params.status}`);
    return updatedKeyword;
  } catch (error) {
    console.error('Failed to update keyword status:', error);
    throw new Error(`Failed to update keyword status: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * アクティブな日次キーワードを取得
 */
export async function getActiveDailyKeywords() {
  try {
    const keywords = await prisma.keyword.findMany({
      where: {
        isActive: true,
        schedule: 'daily',
      },
      select: {
        id: true,
        keyword: true,
        schedule: true,
        isActive: true,
        status: true,
        lastExecution: true,
        recentCount: true,
        totalCount: true,
      },
      orderBy: {
        lastExecution: 'asc', // 最後に実行されたのが古い順
      },
    });

    console.log(`Found ${keywords.length} active daily keywords`);
    return keywords;
  } catch (error) {
    console.error('Failed to get active daily keywords:', error);
    throw new Error(`Failed to get active daily keywords: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * キーワードの存在確認
 */
export async function checkKeywordExists(keywordId: number) {
  try {
    const keyword = await prisma.keyword.findUnique({
      where: { id: keywordId },
      select: {
        id: true,
        keyword: true,
        isActive: true,
        schedule: true,
        status: true,
      },
    });

    return keyword;
  } catch (error) {
    console.error('Failed to check keyword existence:', error);
    throw new Error(`Failed to check keyword existence: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * 実行中の履歴レコードを取得
 */
export async function getRunningHistoryByKeyword(keywordId: number) {
  try {
    const runningHistory = await prisma.collectionHistory.findFirst({
      where: {
        keywordId,
        status: 'RUNNING',
      },
      orderBy: {
        startTime: 'desc',
      },
    });

    return runningHistory;
  } catch (error) {
    console.error('Failed to get running history:', error);
    throw new Error(`Failed to get running history: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * 最近の履歴レコードを取得
 */
export async function getRecentHistoryByKeyword(keywordId: number, limit: number = 10) {
  try {
    const recentHistory = await prisma.collectionHistory.findMany({
      where: {
        keywordId,
      },
      orderBy: {
        startTime: 'desc',
      },
      take: limit,
    });

    return recentHistory;
  } catch (error) {
    console.error('Failed to get recent history:', error);
    throw new Error(`Failed to get recent history: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * 統計情報を取得
 */
export async function getExecutionStats(keywordId?: number) {
  try {
    const whereClause = keywordId ? { keywordId } : {};

    const stats = await prisma.collectionHistory.aggregate({
      where: whereClause,
      _count: {
        id: true,
      },
      _sum: {
        accountsCollected: true,
        duration: true,
      },
      _avg: {
        duration: true,
      },
    });

    const statusCounts = await prisma.collectionHistory.groupBy({
      by: ['status'],
      where: whereClause,
      _count: {
        status: true,
      },
    });

    return {
      totalExecutions: stats._count.id,
      totalAccountsCollected: stats._sum.accountsCollected || 0,
      totalDuration: stats._sum.duration || 0,
      averageDuration: stats._avg.duration || 0,
      statusCounts: statusCounts.reduce((acc, item) => {
        acc[item.status] = item._count.status;
        return acc;
      }, {} as Record<string, number>),
    };
  } catch (error) {
    console.error('Failed to get execution stats:', error);
    throw new Error(`Failed to get execution stats: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Prismaクライアントを切断
 */
export async function disconnectPrisma() {
  try {
    await prisma.$disconnect();
  } catch (error) {
    console.error('Failed to disconnect Prisma:', error);
  }
}

// デフォルトエクスポート
export default {
  createCollectionHistory,
  updateCollectionHistory,
  updateKeywordStatus,
  getActiveDailyKeywords,
  checkKeywordExists,
  getRunningHistoryByKeyword,
  getRecentHistoryByKeyword,
  getExecutionStats,
  disconnectPrisma,
};