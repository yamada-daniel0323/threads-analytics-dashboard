import { PrismaClient } from '@prisma/client';
import { runScrapingJob } from '../lib/scraper-service.js';
import { createCollectionHistorySafe, getRunningJobs } from '../src/lib/utils/collection-history-utils.js';
import path from 'path';
import fs from 'fs/promises';

const prisma = new PrismaClient();

async function countProfilesForKeyword(keywordText: string): Promise<number> {
  try {
    const scraperPath = process.env.SCRAPER_PATH || path.join(process.cwd(), 'scraper');
    const primaryPath = path.join(scraperPath, 'apify_storage', 'datasets', 'default', 'all_profiles.json');
    const fallbackPath = path.join(scraperPath, 'data', 'all_profiles.json');

    let raw = '';
    try {
      raw = await fs.readFile(primaryPath, 'utf-8');
    } catch {
      raw = await fs.readFile(fallbackPath, 'utf-8');
    }

    let profiles: any[] = [];
    try {
      const parsed = JSON.parse(raw);
      profiles = Array.isArray(parsed) ? parsed : [];
    } catch {
      profiles = raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith('{') && line.endsWith('}'))
        .map((line) => {
          try { return JSON.parse(line); } catch { return null; }
        })
        .filter((x) => !!x);
    }

    const filtered = profiles.filter((x: any) => x && x.searchKeyword === keywordText);
    return filtered.length;
  } catch (error: any) {
    console.warn('プロファイル数の取得に失敗:', error?.message || String(error));
    return 0;
  }
}

async function recordHistoryScheduled(keywordId: number, keyword: string, status: 'COMPLETED' | 'FAILED', accountsCollected: number, errorMessage?: string) {
  const now = new Date();
  try {
    const historyResult = await createCollectionHistorySafe({
      jobId: `sched_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      keywordId,
      keyword,
      status,
      startTime: now,
      endTime: new Date(),
      accountsCollected,
      errorMessage,
      executionType: 'scheduled',
      priority: 'normal',
    });
    
    if (!historyResult.success) {
      console.warn(`[Scheduler] 重複のため履歴作成をスキップ: ${keyword} (${historyResult.error})`);
    }
  } catch (e: any) {
    console.error('スケジュール履歴の作成に失敗:', e?.message || String(e));
  }
}

async function processDailyActiveKeywords() {
  console.log(`[Scheduler] Starting daily run at ${new Date().toISOString()}`);
  const keywords = await prisma.keyword.findMany({
    where: { isActive: true, schedule: 'daily' },
    select: { id: true, keyword: true, status: true, totalCount: true },
  });

  console.log(`[Scheduler] Active daily keywords: ${keywords.length}`);

  for (const k of keywords) {
    // 既に実行中ならスキップ
    if (k.status === 'running') {
      console.log(`[Scheduler] Skip running keyword: ${k.keyword} (${k.id})`);
      continue;
    }

    // 重複実行チェック（5分以内の実行があるかチェック）
    const runningJobs = await getRunningJobs();
    const isAlreadyRunning = runningJobs.some(job => 
      job.keyword === k.keyword && 
      job.executionType === 'scheduled' &&
      (new Date().getTime() - new Date(job.startTime).getTime()) < 5 * 60 * 1000
    );
    
    if (isAlreadyRunning) {
      console.log(`[Scheduler] Skip duplicate execution: ${k.keyword} (${k.id}) - already running within 5 minutes`);
      continue;
    }

    try {
      console.log(`[Scheduler] Running keyword: "${k.keyword}" (ID=${k.id})`);
      await prisma.keyword.update({
        where: { id: k.id },
        data: { status: 'running', lastExecution: new Date() },
      });

      const result = await runScrapingJob(k.keyword, { maxProfiles: 100, timeout: 5 * 60 * 1000 }) as { success: boolean; error?: any; results?: any };

      if (result && result.success) {
        const profileCount = await countProfilesForKeyword(k.keyword);
        await prisma.keyword.update({
          where: { id: k.id },
          data: {
            status: 'completed',
            recentCount: profileCount,
            totalCount: { increment: profileCount },
          },
        });
        await recordHistoryScheduled(k.id, k.keyword, 'COMPLETED', profileCount);
        console.log(`[Scheduler] Completed: ${k.keyword} (${k.id}) => ${profileCount} profiles`);
      } else {
        await prisma.keyword.update({ where: { id: k.id }, data: { status: 'failed' } });
        await recordHistoryScheduled(k.id, k.keyword, 'FAILED', 0, (result && result.error) ? String(result.error) : 'スクレイピングに失敗しました');
        console.error(`[Scheduler] Failed: ${k.keyword} (${k.id})`);
      }
    } catch (error: any) {
      console.error(`[Scheduler] Error processing keyword ${k.id}:`, error?.message || String(error));
      try {
        await prisma.keyword.update({ where: { id: k.id }, data: { status: 'failed' } });
        await recordHistoryScheduled(k.id, k.keyword, 'FAILED', 0, error?.message || 'スケジュール実行中にエラーが発生しました');
      } catch (e2: any) {
        console.error('[Scheduler] Error updating DB after failure:', e2?.message || String(e2));
      }
    }
  }
}

function scheduleDailyAt(hour: number, minute: number) {
  function scheduleNext() {
    const now = new Date();
    const next = new Date(now.getTime());
    next.setHours(hour, minute, 0, 0);
    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }
    const delay = next.getTime() - now.getTime();
    console.log(`[Scheduler] Next run scheduled at ${next.toISOString()} (in ${Math.round(delay/1000)}s)`);
    setTimeout(async () => {
      try {
        await processDailyActiveKeywords();
      } finally {
        scheduleNext();
      }
    }, delay);
  }
  scheduleNext();
}

// テスト用：短時間間隔でのスケジューリング
function scheduleEveryMinutes(minutes: number) {
  function scheduleNext() {
    const delay = minutes * 60 * 1000; // 分をミリ秒に変換
    const nextRun = new Date(Date.now() + delay);
    console.log(`[Scheduler] Next run scheduled at ${nextRun.toISOString()} (in ${Math.round(delay/1000)}s)`);
    setTimeout(async () => {
      try {
        console.log(`[Scheduler] Starting scheduled execution at ${new Date().toISOString()}`);
        await processDailyActiveKeywords();
        console.log(`[Scheduler] Completed scheduled execution at ${new Date().toISOString()}`);
      } catch (error: any) {
        console.error(`[Scheduler] Error during scheduled execution:`, error?.message || String(error));
      } finally {
        scheduleNext();
      }
    }, delay);
  }
  scheduleNext();
}

async function main() {
  const runNow = process.argv.includes('--run-now');
  const testMode = process.argv.includes('--test-mode');
  
  if (runNow) {
    await processDailyActiveKeywords();
    await prisma.$disconnect();
    return;
  }
  
  if (testMode) {
    console.log('[Scheduler] Starting in test mode - 2 minute intervals');
    scheduleEveryMinutes(2);
  } else {
    scheduleDailyAt(13, 0);
  }
}

main().catch(async (e) => {
  console.error('[Scheduler] Fatal error:', e?.message || String(e));
  await prisma.$disconnect();
  process.exit(1);
});