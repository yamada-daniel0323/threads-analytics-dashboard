import { PrismaClient } from '@prisma/client';
import { runScrapingJob } from '../lib/scraper-service.js';
import path from 'path';
import fs from 'fs/promises';

const prisma = new PrismaClient();

async function countProfilesForKeyword(keywordText: string): Promise<number> {
  try {
    const dataDir = path.join(process.cwd(), 'scraper', 'data');
    const filePath = path.join(dataDir, `${keywordText}_profiles.json`);
    
    try {
      const data = await fs.readFile(filePath, 'utf-8');
      const profiles = JSON.parse(data);
      return Array.isArray(profiles) ? profiles.length : 0;
    } catch (fileError) {
      console.log(`[Scheduler] No existing data file for keyword: ${keywordText}`);
      return 0;
    }
  } catch (error) {
    console.error(`[Scheduler] Error counting profiles for ${keywordText}:`, error);
    return 0;
  }
}

async function recordHistoryScheduled(keywordId: number, status: 'COMPLETED' | 'FAILED', accountsCollected: number, errorMessage?: string) {
  try {
    // キーワード情報を取得
    const keyword = await prisma.keyword.findUnique({
      where: { id: keywordId },
      select: { keyword: true }
    });
    
    if (!keyword) {
      console.error(`[Scheduler] Keyword not found for ID: ${keywordId}`);
      return;
    }

    await prisma.collectionHistory.create({
      data: {
        keywordId,
        keyword: keyword.keyword,
        status,
        executionType: 'scheduled',
        accountsCollected,
        errorMessage,
        startTime: new Date(),
        endTime: new Date(),
      },
    });
    console.log(`[Scheduler] History recorded for keyword ${keywordId}: ${status}, ${accountsCollected} accounts`);
  } catch (error) {
    console.error('[Scheduler] Error recording history:', error);
  }
}

async function processDailyActiveKeywords() {
  console.log('[Scheduler] ⏰ TEST EXECUTION STARTED at', new Date().toISOString());
  
  try {
    const activeKeywords = await prisma.keyword.findMany({
      where: {
        schedule: 'daily',
        isActive: true,
      },
    });

    console.log(`[Scheduler] Found ${activeKeywords.length} active daily keywords`);

    for (const keyword of activeKeywords) {
      console.log(`[Scheduler] 🔍 Processing keyword: ${keyword.keyword}`);
      
      try {
        const beforeCount = await countProfilesForKeyword(keyword.keyword);
        console.log(`[Scheduler] Before scraping: ${beforeCount} profiles for "${keyword.keyword}"`);
        
        await runScrapingJob(keyword.keyword);
        
        const afterCount = await countProfilesForKeyword(keyword.keyword);
        const newProfiles = afterCount - beforeCount;
        
        console.log(`[Scheduler] After scraping: ${afterCount} profiles for "${keyword.keyword}" (+${newProfiles} new)`);
        
        // 成功時の履歴記録
        await recordHistoryScheduled(keyword.id, 'COMPLETED', newProfiles);
        
        // キーワードの最終実行時刻を更新
        await prisma.keyword.update({
          where: { id: keyword.id },
          data: { lastExecution: new Date() },
        });
        
        console.log(`[Scheduler] ✅ Completed processing for keyword: ${keyword.keyword}`);
      } catch (error) {
        console.error(`[Scheduler] ❌ Error processing keyword ${keyword.keyword}:`, error);
        await recordHistoryScheduled(keyword.id, 'FAILED', 0, error instanceof Error ? error.message : String(error));
      }
    }
    
    console.log('[Scheduler] 🎉 TEST EXECUTION COMPLETED at', new Date().toISOString());
  } catch (error) {
    console.error('[Scheduler] Fatal error in processDailyActiveKeywords:', error);
    throw error;
  }
}

function scheduleTestAt(hour: number, minute: number) {
  function scheduleNext() {
    const now = new Date();
    const next = new Date(now.getTime());
    next.setHours(hour, minute, 0, 0);
    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }
    const delay = next.getTime() - now.getTime();
    console.log(`[Scheduler] 🧪 TEST SCHEDULER - Next run scheduled at ${next.toISOString()} (in ${Math.round(delay/1000)}s)`);
    setTimeout(async () => {
      try {
        await processDailyActiveKeywords();
      } catch (error) {
        console.error('[Scheduler] Test execution failed:', error);
      } finally {
        console.log('[Scheduler] 🛑 Test completed. Exiting...');
        await prisma.$disconnect();
        process.exit(0);
      }
    }, delay);
  }
  scheduleNext();
}

async function main() {
  const runNow = process.argv.includes('--run-now');
  
  if (runNow) {
    console.log('[Scheduler] 🚀 Running test immediately...');
    await processDailyActiveKeywords();
    await prisma.$disconnect();
    return;
  }
  
  // テスト用: 12:45に実行
  console.log('[Scheduler] 🧪 Starting TEST scheduler for 12:45 execution');
  scheduleTestAt(12, 45);
}

main().catch(async (e) => {
  console.error('[Scheduler] Fatal error:', e?.message || String(e));
  await prisma.$disconnect();
  process.exit(1);
});