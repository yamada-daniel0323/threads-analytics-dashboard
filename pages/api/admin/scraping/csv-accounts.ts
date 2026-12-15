import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';
import { runScrapingJob } from '../../../../lib/scraper-service.js';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { 
      selectedAccounts, // 選択されたアカウントIDの配列
      maxProfiles,      // 最大プロファイル数（オプション）
      timeout          // タイムアウト（オプション）
    } = req.body;

    // CSVインポートしたアカウントを取得
    let accountsToScrape;
    
    if (selectedAccounts && selectedAccounts.length > 0) {
      // 特定のアカウントが選択されている場合
      accountsToScrape = await prisma.threadsProfile.findMany({
        where: {
          id: {
            in: selectedAccounts
          }
        },
        select: {
          id: true,
          username: true,
          url: true
        }
      });
    } else {
      // 全てのCSVインポートアカウントを対象とする場合
      // フォロワー数が0のアカウント（まだスクレイピングされていない）を優先
      accountsToScrape = await prisma.threadsProfile.findMany({
        where: {
          followers: 0 // まだスクレイピングされていないアカウント
        },
        select: {
          id: true,
          username: true,
          url: true
        },
        take: maxProfiles || 100 // デフォルトで100件まで
      });
    }

    if (!accountsToScrape || accountsToScrape.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'スクレイピング対象のアカウントが見つかりません' 
      });
    }

    // スクレイピング用のURLリストを作成
    const startUrls = accountsToScrape.map(account => account.url);
    
    // スクレイピングジョブを実行
    const scrapingResult = await runScrapingJob('CSV一括インポートアカウント', {
      startUrls,
      maxProfiles: startUrls.length,
      timeout: timeout || 15 * 60 * 1000 // デフォルト15分
    }) as { success: boolean; error?: any; results?: any };

    if (scrapingResult.success) {
      res.status(200).json({
        success: true,
        data: {
          message: 'CSVアカウントのスクレイピングを開始しました',
          accountsCount: accountsToScrape.length,
          jobResult: scrapingResult
        }
      });
    } else {
      res.status(500).json({
        success: false,
        error: scrapingResult.error || 'スクレイピングの実行に失敗しました'
      });
    }

  } catch (error: any) {
    console.error('CSVアカウントスクレイピングエラー:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'CSVアカウントのスクレイピングに失敗しました'
    });
  } finally {
    await prisma.$disconnect();
  }
}