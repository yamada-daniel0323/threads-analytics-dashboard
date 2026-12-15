/**
 * スクレイピング状態監視API
 * GET /api/admin/scraping/status - スクレイピング状態取得
 */

import { getScrapingJobStatus, getScrapingResults } from '../../../../lib/scraper-service.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { jobId, keywordId } = req.query;

      if (!jobId && !keywordId) {
        return res.status(400).json({
          success: false,
          error: 'jobIdまたはkeywordIdが必要です'
        });
      }

      let jobStatus = null;
      let keyword = null;

      // キーワードIDが指定された場合、関連するジョブを検索
      if (keywordId) {
        keyword = await prisma.keyword.findUnique({
          where: { id: parseInt(keywordId) }
        });

        if (!keyword) {
          return res.status(404).json({
            success: false,
            error: 'キーワードが見つかりません'
          });
        }

        // 最新の収集履歴からジョブIDを取得
        const latestHistory = await prisma.collectionHistory.findFirst({
          where: { keywordId: parseInt(keywordId) },
          orderBy: { createdAt: 'desc' }
        });

        if (latestHistory && latestHistory.jobId) {
          try {
            jobStatus = await getScrapingJobStatus(latestHistory.jobId);
          } catch (error) {
            console.error('Failed to get job status:', error);
          }
        }
      } else if (jobId) {
        // ジョブIDが直接指定された場合
        try {
          jobStatus = await getScrapingJobStatus(jobId);
        } catch (error) {
          console.error('Failed to get job status:', error);
          return res.status(404).json({
            success: false,
            error: 'ジョブが見つかりません'
          });
        }
      }

      // ジョブが完了している場合、結果を取得してデータベースを更新
      if (jobStatus && jobStatus.status === 'SUCCEEDED') {
        try {
          const results = await getScrapingResults(jobStatus.id);
          
          if (results && results.length > 0 && keyword) {
            // データベースに結果を保存
            await saveScrapingResults(keyword.id, results);
            
            // キーワードの状態を更新
            await prisma.keyword.update({
              where: { id: keyword.id },
              data: {
                status: 'completed',
                lastExecutedAt: new Date(),
                recentCount: results.length,
                totalCount: { increment: results.length }
              }
            });

            // 収集履歴を更新
            await prisma.collectionHistory.updateMany({
              where: {
                keywordId: keyword.id,
                jobId: jobStatus.id
              },
              data: {
                status: 'COMPLETED',
                endTime: new Date(),
                accountsCollected: results.length
              }
            });
          }
        } catch (error) {
          console.error('Failed to process scraping results:', error);
        }
      } else if (jobStatus && jobStatus.status === 'FAILED') {
        // ジョブが失敗した場合
        if (keyword) {
          await prisma.keyword.update({
            where: { id: keyword.id },
            data: { status: 'failed' }
          });

          await prisma.collectionHistory.updateMany({
            where: {
              keywordId: keyword.id,
              jobId: jobStatus.id
            },
            data: {
              status: 'FAILED',
              endTime: new Date(),
              errorMessage: jobStatus.statusMessage || 'スクレイピングに失敗しました'
            }
          });
        }
      }

      res.status(200).json({
        success: true,
        data: {
          jobStatus,
          keyword: keyword ? {
            id: keyword.id,
            keyword: keyword.keyword,
            status: keyword.status,
            lastExecutedAt: keyword.lastExecutedAt,
            recentCount: keyword.recentCount,
            totalCount: keyword.totalCount
          } : null
        }
      });

    } else {
      res.status(405).json({
        success: false,
        error: 'Method not allowed'
      });
    }

  } catch (error) {
    console.error('Scraping status API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      details: error.message
    });
  }
}

/**
 * スクレイピング結果をデータベースに保存
 */
async function saveScrapingResults(keywordId, results) {
  try {
    for (const result of results) {
      // プロフィール情報を保存
      if (result.profileUrl && result.username) {
        await prisma.profile.upsert({
          where: { profileUrl: result.profileUrl },
          update: {
            username: result.username,
            profileText: result.profileText || '',
            lastScrapedAt: new Date()
          },
          create: {
            profileUrl: result.profileUrl,
            username: result.username,
            profileText: result.profileText || '',
            lastScrapedAt: new Date()
          }
        });
      }

      // 投稿情報を保存
      if (result.postUrl) {
        await prisma.post.upsert({
          where: { postUrl: result.postUrl },
          update: {
            content: result.content || '',
            authorProfileUrl: result.profileUrl,
            lastScrapedAt: new Date()
          },
          create: {
            postUrl: result.postUrl,
            content: result.content || '',
            authorProfileUrl: result.profileUrl,
            keywordId: keywordId,
            lastScrapedAt: new Date()
          }
        });
      }
    }
  } catch (error) {
    console.error('Failed to save scraping results:', error);
    throw error;
  }
}