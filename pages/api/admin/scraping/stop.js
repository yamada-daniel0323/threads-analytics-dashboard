/**
 * スクレイピングジョブ停止API
 * POST /api/admin/scraping/stop - スクレイピングジョブ停止
 */

import { stopScrapingJob } from '../../../../lib/scraper-service.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      const { jobId, keywordId } = req.body;

      if (!jobId && !keywordId) {
        return res.status(400).json({
          success: false,
          error: 'jobIdまたはkeywordIdが必要です'
        });
      }

      let targetJobId = jobId;
      let keyword = null;

      // キーワードIDが指定された場合、関連するジョブを検索
      if (keywordId && !jobId) {
        keyword = await prisma.keyword.findUnique({
          where: { id: parseInt(keywordId) }
        });

        if (!keyword) {
          return res.status(404).json({
            success: false,
            error: 'キーワードが見つかりません'
          });
        }

        // 実行中の収集履歴からジョブIDを取得
        const runningHistory = await prisma.collectionHistory.findFirst({
          where: {
            keywordId: parseInt(keywordId),
            status: 'running'
          },
          orderBy: { createdAt: 'desc' }
        });

        if (!runningHistory || !runningHistory.jobId) {
          return res.status(400).json({
            success: false,
            error: '実行中のジョブが見つかりません'
          });
        }

        targetJobId = runningHistory.jobId;
      } else if (keywordId) {
        keyword = await prisma.keyword.findUnique({
          where: { id: parseInt(keywordId) }
        });
      }

      // スクレイピングジョブを停止
      try {
        const result = await stopScrapingJob(targetJobId);

        // データベースの状態を更新
        if (keyword) {
          await prisma.keyword.update({
            where: { id: keyword.id },
            data: { status: 'stopped' }
          });
        }

        // 収集履歴を更新
        await prisma.collectionHistory.updateMany({
          where: { jobId: targetJobId },
          data: {
            status: 'STOPPED',
            endTime: new Date(),
            errorMessage: 'ユーザーによって停止されました'
          }
        });

        res.status(200).json({
          success: true,
          data: {
            jobId: targetJobId,
            result
          },
          message: 'スクレイピングジョブが停止されました'
        });

      } catch (error) {
        console.error('Failed to stop scraping job:', error);
        
        // エラーの場合もデータベースを更新
        if (keyword) {
          await prisma.keyword.update({
            where: { id: keyword.id },
            data: { status: 'failed' }
          });
        }

        await prisma.collectionHistory.updateMany({
          where: { jobId: targetJobId },
          data: {
            status: 'failed',
            completedAt: new Date(),
            errorMessage: 'ジョブの停止に失敗しました'
          }
        });

        return res.status(500).json({
          success: false,
          error: 'ジョブの停止に失敗しました',
          details: error.message
        });
      }

    } else {
      res.status(405).json({
        success: false,
        error: 'Method not allowed'
      });
    }

  } catch (error) {
    console.error('Stop scraping API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      details: error.message
    });
  }
}