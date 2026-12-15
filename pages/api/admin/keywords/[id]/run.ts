import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';
import { runScrapingJob } from '../../../../../lib/scraper-service.js';
import { createCollectionHistorySafe } from '../../../../../src/lib/utils/collection-history-utils';
import fs from 'fs/promises';
import path from 'path';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { id } = req.query;
    const keywordId = parseInt(id as string);

    if (isNaN(keywordId)) {
      return res.status(400).json({ success: false, error: 'Invalid keyword ID' });
    }

    switch (req.method) {
      case 'POST':
        return await handleRun(req, res, keywordId);
      case 'DELETE':
        return await handleStop(req, res, keywordId);
      default:
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Keyword run API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function handleRun(req: NextApiRequest, res: NextApiResponse, keywordId: number) {
  const source = typeof req.body === 'object' && req.body ? (req.body as any).source : undefined;
  // キーワードの存在確認
  const keyword = await prisma.keyword.findUnique({
    where: { id: keywordId }
  });

  if (!keyword) {
    return res.status(404).json({
      success: false,
      error: 'キーワードが見つかりません'
    });
  }

  // 既に実行中かチェック
  if (keyword.status === 'running') {
    return res.status(400).json({
      success: false,
      error: 'このキーワードは既に実行中です'
    });
  }

  // ON/OFFはスケジュール制御のみのため、isActiveに関係なく即時実行を許可

  try {
    // 原子的操作でステータスを更新（競合状態を防ぐ）
    const updatedKeyword = await prisma.keyword.updateMany({
      where: { 
        id: keywordId,
        status: { not: 'running' } // 実行中でない場合のみ更新
      },
      data: {
        status: 'running',
        lastExecution: new Date()
      }
    });

    // 更新されなかった場合は既に実行中
    if (updatedKeyword.count === 0) {
      return res.status(409).json({
        success: false,
        error: 'このキーワードは既に実行中です'
      });
    }

    // バックグラウンドでスクレイピング実行
    executeScrapingInBackground(keywordId, keyword.keyword, source);

    res.status(200).json({
      success: true,
      data: {
        message: 'キーワードの実行を開始しました',
        keywordId: keywordId,
        status: 'running'
      }
    });
  } catch (error) {
    console.error('Failed to start keyword execution:', error);
    res.status(500).json({
      success: false,
      error: 'キーワードの実行開始に失敗しました'
    });
  }
}

async function handleStop(req: NextApiRequest, res: NextApiResponse, keywordId: number) {
  // キーワードの存在確認
  const keyword = await prisma.keyword.findUnique({
    where: { id: keywordId }
  });

  if (!keyword) {
    return res.status(404).json({
      success: false,
      error: 'キーワードが見つかりません'
    });
  }

  // 実行中でない場合はエラー
  if (keyword.status !== 'running') {
    return res.status(400).json({
      success: false,
      error: 'このキーワードは実行中ではありません'
    });
  }

  try {
    // ステータスを待機中に更新
    await prisma.keyword.update({
      where: { id: keywordId },
      data: {
        status: 'waiting'
      }
    });

    res.status(200).json({
      success: true,
      data: {
        message: 'キーワードの実行を停止しました',
        keywordId: keywordId,
        status: 'waiting'
      }
    });
  } catch (error) {
    console.error('Failed to stop keyword execution:', error);
    res.status(500).json({
      success: false,
      error: 'キーワードの実行停止に失敗しました'
    });
  }
}

// バックグラウンドでスクレイピングを実行する関数
async function executeScrapingInBackground(keywordId: number, keywordText: string, source?: string) {
  try {
    console.log(`バックグラウンドスクレイピング開始: キーワード="${keywordText}", ID=${keywordId}`);
    
    // キーワードの状態を「実行中」に更新
    await prisma.keyword.update({
      where: { id: keywordId },
      data: { status: 'running' }
    });

    // 直接スクレイピングサービスを呼び出し
    // バルク実行の場合はsourceを渡してジョブIDにプレフィックスを付与
    const result = await runScrapingJob(keywordText, { source }) as { success: boolean; error?: any; results?: any };
    
    if (result.success) {
      // プロファイル数を計算（apify_storageが無い場合はdata配下にフォールバックし、キーワードでフィルタ）
      let profileCount = 0;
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
          // JSON Linesや改行区切りの可能性に対応
          profiles = raw
            .split(/\r?\n/) 
            .map((line) => line.trim())
            .filter((line) => line.startsWith('{') && line.endsWith('}'))
            .map((line) => {
              try { return JSON.parse(line); } catch { return null; }
            })
            .filter((x) => !!x);
        }

        const filtered = profiles.filter((x) => x && x.searchKeyword === keywordText);
        profileCount = filtered.length;
      } catch (error) {
        console.warn('プロファイル数の取得に失敗:', error instanceof Error ? error.message : String(error));
      }

      // 成功時の処理
      await prisma.keyword.update({
        where: { id: keywordId },
        data: {
          status: 'completed',
          recentCount: profileCount,
          totalCount: {
            increment: profileCount
          }
        }
      });

      // コレクション履歴を記録（重複防止機能付き）
      const historyResult = await createCollectionHistorySafe({
        jobId: source === 'run_all_active' ? `bulk_all_${Date.now()}_${keywordId}` : undefined,
        keyword: keywordText,
        keywordId,
        status: 'COMPLETED',
        accountsCollected: profileCount,
        executionType: 'manual',
        priority: 'normal',
        startTime: new Date(),
        endTime: new Date(),
      });
      
      if (!historyResult.success) {
        console.warn(`重複のため履歴作成をスキップ: ${keywordText} (${historyResult.error})`);
      }

      console.log(`Background scraping completed for keyword ${keywordId}: ${profileCount} profiles`);

    } else {
      // 失敗時の処理
      await prisma.keyword.update({
        where: { id: keywordId },
        data: { status: 'failed' }
      });

      // エラー履歴を記録（重複防止機能付き）
      const historyResult = await createCollectionHistorySafe({
        jobId: source === 'run_all_active' ? `bulk_all_${Date.now()}_${keywordId}` : undefined,
        keyword: keywordText,
        keywordId,
        status: 'FAILED',
        accountsCollected: 0,
        errorMessage: result.error || 'スクレイピングに失敗しました',
        executionType: 'manual',
        priority: 'normal',
        startTime: new Date(),
        endTime: new Date(),
      });
      
      if (!historyResult.success) {
        console.warn(`重複のため履歴作成をスキップ: ${keywordText} (${historyResult.error})`);
      }

      console.error(`Background scraping failed for keyword ${keywordId}:`, result.error);
    }

  } catch (error) {
    console.error('Background scraping failed:', error);
    
    // エラー時はステータスを失敗に設定
    await prisma.keyword.update({
      where: { id: keywordId },
      data: { status: 'failed' }
    });

    // エラー履歴は既にrunScrapingJob内で記録されるため、ここでは重複作成しない
    console.log('エラー履歴はスクレイパー内で記録済みのため、重複作成をスキップします');
  }
}