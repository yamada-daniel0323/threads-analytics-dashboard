import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient, ProfileStatus } from '@prisma/client';
import { runScrapingJob } from '../../../../lib/scraper-service.js';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { syncType } = req.body;

    if (!syncType || !['active', 'published', 'all'].includes(syncType)) {
      return res.status(400).json({ success: false, error: 'Invalid sync type' });
    }

    // 同期対象のアカウントを取得
    let accountsToSync;
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    switch (syncType) {
      case 'active':
        // 7日以内に投稿があるアカウント
        accountsToSync = await prisma.threadsProfile.findMany({
          where: {
            lastPostDate: {
              gte: sevenDaysAgo
            }
          },
          select: {
            id: true,
            username: true,
            url: true
          }
        });
        break;
      
      case 'published':
        // 公開中のアカウント
        accountsToSync = await prisma.threadsProfile.findMany({
          where: {
            status: 'PUBLISHED'
          },
          select: {
            id: true,
            username: true,
            url: true
          }
        });
        break;
      
      case 'all':
        // すべてのアカウント
        accountsToSync = await prisma.threadsProfile.findMany({
          select: {
            id: true,
            username: true,
            url: true
          }
        });
        break;
      
      default:
        return res.status(400).json({ success: false, error: 'Invalid sync type' });
    }

    if (!accountsToSync || accountsToSync.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: '同期対象のアカウントが見つかりませんでした' 
      });
    }

    console.log(`[Account Sync] Starting sync for ${accountsToSync.length} accounts (type: ${syncType})`);

    // スクレイピング用のURLリストを作成
    const startUrls = accountsToSync.map(account => account.url);
    
    // 収集履歴を作成（同期全体で1つの履歴）
    const jobId = `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = new Date();
    
    let collectionHistory;
    try {
      collectionHistory = await prisma.collectionHistory.create({
        data: {
          keyword: `アカウント同期 - ${syncType === 'active' ? 'アクティブ' : syncType === 'published' ? '公開中' : 'すべて'}`,
          jobId,
          status: 'RUNNING',
          startTime,
          executionType: 'manual',
          priority: 'normal',
          accountsCollected: 0
        }
      });
      console.log(`[Account Sync] Created collection history: ${collectionHistory.id}`);
    } catch (error) {
      console.error('[Account Sync] Failed to create collection history:', error);
    }
    
    // スクレイピングジョブをバックグラウンドで実行（並列処理）
    // レスポンスをすぐに返し、バックグラウンドで処理を続行
    (async () => {
      let successCount = 0;
      let failureCount = 0;
      
      try {
        console.log(`[Account Sync] Running scraping job for ${startUrls.length} accounts...`);
        
        // 並列実行のバッチサイズ（同時に処理する数）
        const BATCH_SIZE = 5; // 同時に5アカウントずつ処理
        
        // アカウントをバッチに分割
        for (let i = 0; i < accountsToSync.length; i += BATCH_SIZE) {
          const batch = accountsToSync.slice(i, i + BATCH_SIZE);
          
          console.log(`[Account Sync] Processing batch ${Math.floor(i / BATCH_SIZE) + 1} (${batch.length} accounts)...`);
          
          // バッチ内のアカウントを並列で処理
          const batchPromises = batch.map(async (account) => {
            try {
              console.log(`[Account Sync] Processing account: ${account.username}`);
              
              // スクレイピングジョブを実行
              const scrapingResult = await runScrapingJob(account.username, {
                startUrls: [account.url],
                maxProfiles: 1,
                timeout: 60000 // 60秒
              }) as { success: boolean; error?: any; results?: any };

              if (scrapingResult.success) {
                console.log(`[Account Sync] Successfully synced account: ${account.username}`);
                return { success: true, username: account.username };
              } else {
                console.error(`[Account Sync] Failed to sync account: ${account.username}`, scrapingResult.error);
                return { success: false, username: account.username, error: scrapingResult.error };
              }
            } catch (error) {
              console.error(`[Account Sync] Error syncing account ${account.username}:`, error);
              return { success: false, username: account.username, error };
            }
          });
          
          // バッチ完了を待つ
          const batchResults = await Promise.all(batchPromises);
          const batchSuccessCount = batchResults.filter(r => r.success).length;
          const batchFailureCount = batchResults.filter(r => !r.success).length;
          
          successCount += batchSuccessCount;
          failureCount += batchFailureCount;
          
          console.log(`[Account Sync] Batch completed: ${batchSuccessCount} succeeded, ${batchFailureCount} failed`);
          
          // バッチ間で少し待機（サーバー負荷を考慮）
          if (i + BATCH_SIZE < accountsToSync.length) {
            await new Promise(resolve => setTimeout(resolve, 1000)); // 1秒待機
          }
        }
        
        // 収集履歴を完了状態に更新
        if (collectionHistory) {
          try {
            const endTime = new Date();
            const duration = endTime.getTime() - startTime.getTime();
            
            await prisma.collectionHistory.update({
              where: { id: collectionHistory.id },
              data: {
                status: 'COMPLETED',
                endTime,
                duration: Math.floor(duration),
                accountsCollected: successCount
              }
            });
            
            console.log(`[Account Sync] Updated collection history: ${collectionHistory.id} - ${successCount} accounts collected`);
          } catch (error) {
            console.error('[Account Sync] Failed to update collection history:', error);
          }
        }
        
        console.log(`[Account Sync] Sync process completed: ${successCount} succeeded, ${failureCount} failed out of ${accountsToSync.length} accounts`);
      } catch (error) {
        console.error('[Account Sync] Background sync error:', error);
        
        // エラー時も収集履歴を更新
        if (collectionHistory) {
          try {
            const endTime = new Date();
            const duration = endTime.getTime() - startTime.getTime();
            
            await prisma.collectionHistory.update({
              where: { id: collectionHistory.id },
              data: {
                status: 'FAILED',
                endTime,
                duration: Math.floor(duration),
                errorMessage: error instanceof Error ? error.message : 'Unknown error',
                accountsCollected: successCount
              }
            });
          } catch (updateError) {
            console.error('[Account Sync] Failed to update collection history on error:', updateError);
          }
        }
      }
    })();

    return res.status(200).json({
      success: true,
      message: 'データ同期を開始しました',
      accountCount: accountsToSync.length,
      syncType
    });

  } catch (error) {
    console.error('[Account Sync] Error:', error);
    return res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
  } finally {
    await prisma.$disconnect();
  }
}

