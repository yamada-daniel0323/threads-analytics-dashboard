/**
 * スクレイピング実行API
 * POST /api/admin/scraping/execute
 */

import { runScrapingJob } from '../../../../lib/scraper-service.js';
import { PrismaClient } from '@prisma/client';
import { createCollectionHistorySafe, getRunningJobs } from '../../../../src/lib/utils/collection-history-utils.ts';

const prisma = new PrismaClient();

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { keywordId, keyword } = req.body;

    // 入力検証
    if (!keyword || typeof keyword !== 'string') {
      return res.status(400).json({ error: 'キーワードが必要です' });
    }

    console.log(`スクレイピング実行要求: キーワード="${keyword}", ID=${keywordId}`);

    // 重複実行チェック
    if (keywordId) {
      const runningJobs = await getRunningJobs(parseInt(keywordId));
      if (runningJobs.length > 0) {
        return res.status(409).json({
          success: false,
          error: 'ALREADY_RUNNING',
          message: 'このキーワードは既に実行中です',
          runningJob: runningJobs[0]
        });
      }
    }

    // キーワードの状態を「実行中」に更新
    if (keywordId) {
      try {
        await prisma.keyword.update({
          where: { id: parseInt(keywordId) },
          data: {
            status: 'running',
            lastExecution: new Date()
          }
        });
        console.log(`キーワード状態を更新: ID=${keywordId} -> running`);
      } catch (dbError) {
        console.error('データベース更新エラー:', dbError);
        // データベースエラーでもスクレイピングは続行
      }
    }

    // スクレイピングジョブを実行
    try {
      const result = await runScrapingJob(keyword, {
        maxProfiles: 20,
        timeout: 10 * 60 * 1000 // 10分
      });

      console.log('スクレイピング結果:', {
        success: result.success,
        keyword: result.keyword,
        resultCount: result.results ? Object.keys(result.results).length : 0
      });

      // 結果をデータベースに保存
      if (keywordId && result.success) {
        try {
          // 結果数を計算
          let profileCount = 0;
          if (result.results && result.results['all_profiles.json']) {
            profileCount = Array.isArray(result.results['all_profiles.json']) 
              ? result.results['all_profiles.json'].length 
              : 0;
          }

          // キーワードの状態と結果を更新
          await prisma.keyword.update({
            where: { id: parseInt(keywordId) },
            data: {
              status: 'completed',
              recentCount: profileCount,
              totalCount: {
                increment: profileCount
              }
            }
          });

          // 収集履歴を安全に記録（重複防止付き）
          const historyResult = await createCollectionHistorySafe({
            jobId: `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            keywordId: parseInt(keywordId),
            keyword: keyword,
            status: 'COMPLETED',
            startTime: new Date(Date.now() - 30000), // 30秒前を開始時間とする
            endTime: new Date(),
            duration: 30, // 30秒として記録
            accountsCollected: profileCount,
            executionType: 'manual',
            priority: 'normal'
          });

          if (!historyResult.success) {
            console.warn('収集履歴作成スキップ:', historyResult.message);
          }

          console.log(`データベース更新完了: プロフィール数=${profileCount}`);
        } catch (dbError) {
          console.error('結果保存エラー:', dbError);
        }
      } else if (keywordId && !result.success) {
        // 失敗時の状態更新
        try {
          await prisma.keyword.update({
            where: { id: parseInt(keywordId) },
            data: {
              status: 'failed'
            }
          });

          // 失敗履歴を安全に記録（重複防止付き）
          const failureHistoryResult = await createCollectionHistorySafe({
            jobId: `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            keywordId: parseInt(keywordId),
            keyword: keyword,
            status: 'FAILED',
            startTime: new Date(Date.now() - 30000), // 30秒前を開始時間とする
            endTime: new Date(),
            duration: 30, // 30秒として記録
            accountsCollected: 0,
            errorMessage: result.error || 'Unknown error',
            executionType: 'manual',
            priority: 'normal'
          });

          if (!failureHistoryResult.success) {
            console.warn('失敗履歴作成スキップ:', failureHistoryResult.message);
          }
        } catch (dbError) {
          console.error('失敗状態更新エラー:', dbError);
        }
      }

      // レスポンスを返す
      res.status(200).json({
        success: result.success,
        message: result.success ? 'スクレイピングが完了しました' : 'スクレイピングが失敗しました',
        keyword: result.keyword,
        profileCount: result.results && result.results['all_profiles.json'] 
          ? (Array.isArray(result.results['all_profiles.json']) ? result.results['all_profiles.json'].length : 0)
          : 0,
        timestamp: result.timestamp,
        error: result.error
      });

    } catch (scrapingError) {
      console.error('スクレイピング実行エラー:', scrapingError);

      // エラー時の状態更新
      if (keywordId) {
        try {
          await prisma.keyword.update({
            where: { id: parseInt(keywordId) },
            data: {
              status: 'failed'
            }
          });
        } catch (dbError) {
          console.error('エラー状態更新失敗:', dbError);
        }
      }

      res.status(500).json({
        success: false,
        error: 'スクレイピングの実行中にエラーが発生しました',
        details: scrapingError.message
      });
    }

  } catch (error) {
    console.error('API実行エラー:', error);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      details: error.message
    });
  }
}