import { runScrapingJob } from '../lib/scraper-service.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const rawArg = process.argv[2] || '@hezumaryuaaa';
  const username = rawArg.replace(/^@/, '');
  const profileUrl = `https://www.threads.net/@${username}`;

  console.log(`🔍 スクレイプ開始: @${username}`);
  console.log(`➡️  対象URL: ${profileUrl}`);

  try {
    const result = await runScrapingJob(username, {
      startUrls: [profileUrl],
      maxProfiles: 1,
      timeout: 2 * 60 * 1000,
    });

    console.log(`✅ スクレイプ完了: success=${result.success}, exitCode=${result.exitCode}`);

    // DBを確認
    const profile = await prisma.threadsProfile.findFirst({
      where: { username },
      select: { username: true, displayName: true, url: true, followers: true },
    });

    if (profile) {
      const followersStr = (profile.followers as any)?.toString?.() ?? String(profile.followers ?? '');
      console.log(JSON.stringify({
        source: 'database',
        username: profile.username,
        displayName: profile.displayName ?? null,
        url: profile.url,
        followers: followersStr,
      }, null, 2));
    } else {
      console.log(`⚠️ DB上に @${username} が見つかりませんでした。スクレイプ結果から表示名を参照します。`);
      const items = result.results?.['all_profiles.json'];
      if (Array.isArray(items)) {
        const match = items.find((it: any) => it?.username === username || String(it?.url || '').includes(`/@${username}`));
        if (match) {
          console.log(JSON.stringify({
            source: 'scrape_results',
            username: username,
            displayName: match.displayName ?? null,
            url: match.url ?? null,
          }, null, 2));
        } else {
          console.log('表示名の推定ができませんでした。');
        }
      } else {
        console.log('スクレイプ結果ファイルが読み取れませんでした。');
      }
    }
  } catch (err: any) {
    console.error('❌ スクレイプ実行中にエラーが発生しました:', err?.message || String(err));
  } finally {
    await prisma.$disconnect();
  }
}

main();