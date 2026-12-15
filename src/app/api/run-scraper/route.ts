/**
 * 手動スクレイピング実行API
 * 
 * Apifyを使わずに、ローカルのスクレイピング機能を使用して
 * 手動でキーワードのスクレイピングを実行します。
 * 
 * POST /api/run-scraper
 * 
 * リクエストボディ:
 * {
 *   keywordId: number,
 *   keyword?: string,
 *   maxProfiles?: number,
 *   timeout?: number,
 *   priority?: 'high' | 'normal' | 'low'
 * }
 */

import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { runScrapingJob } from '../../../../lib/scraper-service.js';
import { createCollectionHistorySafe, getRunningJobs } from '../../../lib/utils/collection-history-utils';
import fs from 'fs/promises';
import path from 'path';

const prisma = new PrismaClient();

interface ManualScrapingRequest {
  keywordId: number;
  keyword?: string;
  maxProfiles?: number;
  timeout?: number;
  priority?: 'high' | 'normal' | 'low';
}

/**
 * 履歴レコードを作成（重複防止付き）
 */
async function createCollectionHistory(
  keywordId: number,
  keyword: string,
  startTime: Date,
  status: 'RUNNING' | 'COMPLETED' | 'FAILED',
  profileCount?: number,
  errorMessage?: string
) {
  try {
    const endTime = status === 'RUNNING' ? null : new Date();
    const duration = endTime ? Math.round((endTime.getTime() - startTime.getTime()) / 1000) : null;

    const historyResult = await createCollectionHistorySafe({
      jobId: `manual_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      keywordId,
      keyword,
      status,
      startTime,
      endTime: endTime || undefined,
      accountsCollected: profileCount || 0,
      errorMessage: errorMessage || undefined,
      executionType: 'manual',
      priority: 'normal',
      duration: duration || undefined,
    });

    if (!historyResult.success) {
      console.warn(`重複のため履歴作成をスキップ: ${keyword} (${historyResult.error})`);
      return null;
    }

    console.log(`Collection history created: ${historyResult.data?.id}`);
    return historyResult.data;
  } catch (error) {
    console.error('Failed to create collection history:', error);
    throw error;
  }
}

/**
 * 履歴レコードを更新
 */
async function updateCollectionHistory(
  historyId: string,
  status: 'COMPLETED' | 'FAILED',
  profileCount?: number,
  errorMessage?: string
) {
  try {
    const endTime = new Date();
    
    const historyRecord = await prisma.collectionHistory.findUnique({
      where: { id: historyId },
    });

    if (!historyRecord) {
      throw new Error('History record not found');
    }

    const duration = Math.round((endTime.getTime() - historyRecord.startTime.getTime()) / 1000);

    const updatedRecord = await prisma.collectionHistory.update({
      where: { id: historyId },
      data: {
        status,
        endTime,
        accountsCollected: profileCount || 0,
        errorMessage: errorMessage || null,
        duration,
      },
    });

    console.log(`Collection history updated: ${updatedRecord.id}`);
    return updatedRecord;
  } catch (error) {
    console.error('Failed to update collection history:', error);
    throw error;
  }
}

/**
 * キーワードの状態を更新
 */
async function updateKeywordStatus(
  keywordId: number,
  status: 'running' | 'completed' | 'failed',
  profileCount?: number
) {
  try {
    const updateData: any = {
      status,
      lastExecution: new Date(),
    };

    if (status === 'completed' && profileCount !== undefined) {
      updateData.recentCount = profileCount;
      updateData.totalCount = {
        increment: profileCount,
      };
    }

    const updatedKeyword = await prisma.keyword.update({
      where: { id: keywordId },
      data: updateData,
    });

    console.log(`Keyword updated: ${updatedKeyword.id} - ${updatedKeyword.keyword}`);
    return updatedKeyword;
  } catch (error) {
    console.error('Failed to update keyword:', error);
    throw error;
  }
}

/**
 * スクレイピング結果からプロファイル数を取得
 */
async function getProfileCountFromResults(keyword: string): Promise<number> {
  try {
    const scraperPath = process.env.SCRAPER_PATH || path.join(process.cwd(), 'scraper');
    const primaryPath = path.join(scraperPath, 'apify_storage', 'datasets', 'default', 'all_profiles.json');
    const fallbackPath = path.join(scraperPath, 'data', 'all_profiles.json');

    let raw = '';
    try {
      raw = await fs.readFile(primaryPath, 'utf-8');
    } catch (e1) {
      // フォールバック
      raw = await fs.readFile(fallbackPath, 'utf-8');
    }

    let profiles: any[] = [];
    try {
      const parsed = JSON.parse(raw);
      profiles = Array.isArray(parsed) ? parsed : [];
    } catch (e2) {
      console.warn('プロファイルデータの解析に失敗:', e2);
      return 0;
    }

    // キーワードでフィルタリング
    const filteredProfiles = profiles.filter(profile => 
      profile.keyword && profile.keyword.toLowerCase() === keyword.toLowerCase()
    );

    return filteredProfiles.length;
  } catch (error) {
    console.error('プロファイル数の取得に失敗:', error);
    return 0;
  }
}

/**
 * リクエストボディの検証
 */
function validateRequest(body: any): body is ManualScrapingRequest {
  return (
    typeof body === 'object' &&
    typeof body.keywordId === 'number' &&
    (body.keyword === undefined || typeof body.keyword === 'string') &&
    (body.maxProfiles === undefined || typeof body.maxProfiles === 'number') &&
    (body.timeout === undefined || typeof body.timeout === 'number') &&
    (body.priority === undefined || ['high', 'normal', 'low'].includes(body.priority))
  );
}

export async function POST(request: NextRequest) {
  let historyId: string | null = null;
  
  try {
    // リクエストボディの解析
    const body = await request.json();

    // ペイロードの検証
    if (!validateRequest(body)) {
      return NextResponse.json(
        { success: false, error: 'Invalid request format' },
        { status: 400 }
      );
    }

    const { keywordId, keyword: providedKeyword, maxProfiles, timeout, priority } = body;

    // キーワード情報を取得
    const keywordRecord = await prisma.keyword.findUnique({
      where: { id: keywordId },
    });

    if (!keywordRecord) {
      return NextResponse.json(
        { success: false, error: 'Keyword not found' },
        { status: 404 }
      );
    }

    const keyword = providedKeyword || keywordRecord.keyword;
    const startTime = new Date();

    // 重複実行チェック
    const runningJobs = await getRunningJobs();
    const isAlreadyRunning = runningJobs.some(job => 
      job.keyword === keyword && 
      job.executionType === 'manual' &&
      (new Date().getTime() - new Date(job.startTime).getTime()) < 5 * 60 * 1000
    );
    
    if (isAlreadyRunning) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'ALREADY_RUNNING',
          message: `キーワード "${keyword}" は既に実行中です。5分以内の重複実行は許可されていません。`
        },
        { status: 409 }
      );
    }

    console.log(`Manual scraping started for keyword: ${keyword} (ID: ${keywordId})`);

    // 履歴レコードを作成（実行中状態）
    const historyRecord = await createCollectionHistory(
      keywordId,
      keyword,
      startTime,
      'RUNNING'
    );
    
    if (!historyRecord) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'DUPLICATE_EXECUTION',
          message: `キーワード "${keyword}" の重複実行が検出されました。`
        },
        { status: 409 }
      );
    }
    
    historyId = historyRecord.id;

    // キーワードの状態を「実行中」に更新
    await updateKeywordStatus(keywordId, 'running');

    // スクレイピングジョブを実行
    const scrapingOptions = {
      maxProfiles: maxProfiles || 20,
      timeout: timeout || (10 * 60 * 1000), // デフォルト10分
    };

    const result = await runScrapingJob(keyword, scrapingOptions) as { success: boolean; error?: any; results?: any; stdout?: any; timestamp?: any; stderr?: any; exitCode?: any };

    if (result.success) {
      // プロファイル数を取得
      const profileCount = await getProfileCountFromResults(keyword);

      // 履歴レコードを更新（完了状態）
      await updateCollectionHistory(historyId, 'COMPLETED', profileCount);

      // キーワードの状態を更新（完了状態）
      await updateKeywordStatus(keywordId, 'completed', profileCount);

      console.log(`Manual scraping completed for keyword: ${keyword}, profiles: ${profileCount}`);

      return NextResponse.json({
        success: true,
        data: {
          keywordId,
          keyword,
          status: 'COMPLETED',
          profileCount,
          historyId,
          executionTime: Math.round((new Date().getTime() - startTime.getTime()) / 1000),
          result: {
            stdout: result.stdout,
            timestamp: result.timestamp,
          },
        },
      });

    } else {
      // スクレイピング失敗
      const errorMessage = result.error || 'Unknown scraping error';

      // 履歴レコードを更新（失敗状態）
      await updateCollectionHistory(historyId, 'FAILED', 0, errorMessage);

      // キーワードの状態を更新（失敗状態）
      await updateKeywordStatus(keywordId, 'failed');

      console.error(`Manual scraping failed for keyword: ${keyword}, error: ${errorMessage}`);

      return NextResponse.json({
        success: false,
        error: errorMessage,
        data: {
          keywordId,
          keyword,
          status: 'FAILED',
          historyId,
          executionTime: Math.round((new Date().getTime() - startTime.getTime()) / 1000),
          result: {
            stdout: result.stdout,
            stderr: result.stderr,
            exitCode: result.exitCode,
            timestamp: result.timestamp,
          },
        },
      }, { status: 500 });
    }

  } catch (error) {
    console.error('Manual scraping API error:', error);

    // エラーが発生した場合、履歴レコードを失敗状態に更新
    if (historyId) {
      try {
        await updateCollectionHistory(
          historyId,
          'FAILED',
          0,
          error instanceof Error ? error.message : 'Unknown error'
        );
      } catch (updateError) {
        console.error('Failed to update history on error:', updateError);
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    // Prismaクライアントの切断
    await prisma.$disconnect();
  }
}

// GET メソッドでのヘルスチェック
export async function GET() {
  return NextResponse.json({
    success: true,
    message: 'Manual scraper endpoint is active',
    timestamp: new Date().toISOString(),
  });
}