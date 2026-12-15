import { PrismaClient } from '@prisma/client';
import * as readline from 'readline';

const prisma = new PrismaClient();

// 新しい重み付きER率計算関数
async function calculateWeightedER(username: string, followersCount: number): Promise<number> {
  if (followersCount <= 0) return 0;

  // 最新30投稿を取得
  const posts = await prisma.post.findMany({
    where: {
      author: username
    },
    orderBy: {
      publishedAt: 'desc'
    },
    take: 30
  });

  if (posts.length === 0) return 0;

  // 重み付き計算
  const weights = { likes: 1.0, replies: 1.5, reposts: 2.0 };
  
  const totalWeightedEngagement = posts.reduce((sum, post) => {
    const metadata = post.metadata as any;
    const likes = metadata?.likes || metadata?.likeCount || 0;
    const replies = metadata?.replies || metadata?.replyCount || metadata?.comments || metadata?.commentCount || 0;
    const reposts = metadata?.reposts || metadata?.repostCount || metadata?.shares || metadata?.shareCount || 0;
    
    const weighted = 
      likes * weights.likes + 
      replies * weights.replies + 
      reposts * weights.reposts;
    
    return sum + weighted;
  }, 0);

  const avgEngagement = totalWeightedEngagement / posts.length;
  const engagementRate = (avgEngagement / followersCount) * 100;
  
  return parseFloat(engagementRate.toFixed(2));
}

async function recalculateAllER() {
  try {
    console.log('🔄 全アカウントのER率を新しい重み付き計算で再計算開始...');
    
    // 全てのThreadsProfileを取得
    const profiles = await prisma.threadsProfile.findMany({
      select: {
        id: true,
        username: true,
        displayName: true,
        followers: true,
        engagementRate: true
      }
    });

    console.log(`📊 対象アカウント数: ${profiles.length}件`);
    
    let updatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (let i = 0; i < profiles.length; i++) {
      const profile = profiles[i];
      const progress = `[${i + 1}/${profiles.length}]`;
      
      try {
        console.log(`${progress} 処理中: ${profile.username}`);
        
        const followersCount = Number(profile.followers || 0);
        if (followersCount <= 0) {
          console.log(`  ⏭️  スキップ: フォロワー数が0`);
          skippedCount++;
          continue;
        }

        // 新しいER率を計算
        const newER = await calculateWeightedER(profile.username, followersCount);
        const oldER = profile.engagementRate || 0;
        
        // データベースを更新
        await prisma.threadsProfile.update({
          where: { id: profile.id },
          data: { engagementRate: newER }
        });

        console.log(`  ✅ 更新完了: ${oldER.toFixed(2)}% → ${newER.toFixed(2)}% (差分: ${(newER - oldER).toFixed(2)}%)`);
        updatedCount++;
        
        // 100件ごとに進捗を表示
        if ((i + 1) % 100 === 0) {
          console.log(`\n📈 進捗: ${i + 1}/${profiles.length} 完了 (更新: ${updatedCount}, スキップ: ${skippedCount}, エラー: ${errorCount})\n`);
        }
        
      } catch (error) {
        console.error(`  ❌ エラー: ${profile.username} - ${error}`);
        errorCount++;
      }
    }

    console.log('\n🎉 ER率再計算が完了しました！');
    console.log(`📊 結果サマリー:`);
    console.log(`  - 総アカウント数: ${profiles.length}`);
    console.log(`  - 更新成功: ${updatedCount}`);
    console.log(`  - スキップ: ${skippedCount}`);
    console.log(`  - エラー: ${errorCount}`);

  } catch (error) {
    console.error('❌ 再計算処理でエラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// 確認プロンプト
async function confirmExecution(): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise<boolean>((resolve) => {
    rl.question('⚠️  全アカウントのER率を新しい計算方式で再計算します。続行しますか？ (y/N): ', (answer: string) => {
      rl.close();
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}

// メイン実行
async function main() {
  const confirmed = await confirmExecution();
  
  if (confirmed) {
    await recalculateAllER();
  } else {
    console.log('❌ 処理がキャンセルされました。');
  }
}

main();