import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkAsuParakoER() {
  try {
    console.log('🔍 asu.parakoアカウントを検索中...');
    
    // ThreadsProfileテーブルからasu.parakoを検索
    const profile = await prisma.threadsProfile.findFirst({
      where: {
        username: 'asu.parako'
      }
    });

    if (!profile) {
      console.log('❌ asu.parakoアカウントが見つかりませんでした');
      
      // 類似のユーザー名を検索
      const similarProfiles = await prisma.threadsProfile.findMany({
        where: {
          username: {
            contains: 'asu'
          }
        },
        select: {
          username: true,
          displayName: true,
          followers: true,
          engagementRate: true
        }
      });
      
      if (similarProfiles.length > 0) {
        console.log('\n📋 "asu"を含むアカウント:');
        similarProfiles.forEach(p => {
          console.log(`- ${p.username} (${p.displayName || 'N/A'}) - フォロワー: ${p.followers}, ER率: ${p.engagementRate}%`);
        });
      }
      
      // parako を含むアカウントも検索
      const parakoProfiles = await prisma.threadsProfile.findMany({
        where: {
          username: {
            contains: 'parako'
          }
        },
        select: {
          username: true,
          displayName: true,
          followers: true,
          engagementRate: true
        }
      });
      
      if (parakoProfiles.length > 0) {
        console.log('\n📋 "parako"を含むアカウント:');
        parakoProfiles.forEach(p => {
          console.log(`- ${p.username} (${p.displayName || 'N/A'}) - フォロワー: ${p.followers}, ER率: ${p.engagementRate}%`);
        });
      }
      
      return;
    }

    console.log('✅ asu.parakoアカウントが見つかりました！');
    console.log('\n📊 プロフィール情報:');
    console.log(`- ユーザー名: ${profile.username}`);
    console.log(`- 表示名: ${profile.displayName || 'N/A'}`);
    console.log(`- フォロワー数: ${profile.followers?.toLocaleString() || 'N/A'}`);
    console.log(`- フォロー数: ${profile.following?.toLocaleString() || 'N/A'}`);
    console.log(`- 現在のER率: ${profile.engagementRate || 'N/A'}%`);
    console.log(`- 平均いいね数: ${profile.avgLikes || 'N/A'}`);
    console.log(`- 最終投稿日: ${profile.lastPostDate || 'N/A'}`);

    // 投稿データを取得
    const posts = await prisma.post.findMany({
      where: {
        author: 'asu.parako'
      },
      orderBy: {
        publishedAt: 'desc'
      },
      take: 30 // 最新30投稿
    });

    console.log(`\n📝 投稿データ: ${posts.length}件の投稿が見つかりました`);

    if (posts.length === 0) {
      console.log('⚠️ 投稿データがありません。ER率の再計算はできません。');
      return;
    }

    // 新しいER率計算ロジック（重み付き）
    const weights = { likes: 1.0, replies: 1.5, reposts: 2.0 };
    const validPosts = posts.slice(0, 30); // 最新30投稿
    const followersCount = Number(profile.followers || 0);

    console.log('\n🧮 新しいER率計算（重み付き）:');
    console.log(`- 対象投稿数: ${validPosts.length}件`);
    console.log(`- フォロワー数: ${followersCount.toLocaleString()}`);
    console.log(`- 重み: いいね×${weights.likes}, コメント×${weights.replies}, リポスト×${weights.reposts}`);

    let engagementRate = 0;
    let totalWeightedEngagement = 0;

    if (validPosts.length > 0 && followersCount > 0) {
      console.log('\n📊 投稿別エンゲージメント詳細:');
      
      validPosts.forEach((post, index) => {
        // metadataからエンゲージメントデータを取得
        const metadata = post.metadata as any;
        const likes = metadata?.likes || metadata?.likeCount || 0;
        const replies = metadata?.replies || metadata?.replyCount || metadata?.comments || metadata?.commentCount || 0;
        const reposts = metadata?.reposts || metadata?.repostCount || metadata?.shares || metadata?.shareCount || 0;
        
        const weighted = 
          likes * weights.likes + 
          replies * weights.replies + 
          reposts * weights.reposts;
        
        totalWeightedEngagement += weighted;
        
        console.log(`${index + 1}. ${post.publishedAt?.toISOString().split('T')[0] || 'N/A'}`);
        console.log(`   URL: ${post.url}`);
        console.log(`   いいね: ${likes}, コメント: ${replies}, リポスト: ${reposts}`);
        console.log(`   重み付きエンゲージメント: ${weighted.toFixed(2)}`);
        if (metadata) {
          console.log(`   メタデータ: ${JSON.stringify(metadata)}`);
        }
      });
      
      const avgEngagement = totalWeightedEngagement / validPosts.length;
      engagementRate = (avgEngagement / followersCount) * 100;
      
      console.log('\n📈 計算結果:');
      console.log(`- 総重み付きエンゲージメント: ${totalWeightedEngagement.toFixed(2)}`);
      console.log(`- 平均重み付きエンゲージメント: ${avgEngagement.toFixed(2)}`);
      console.log(`- 新しいER率: ${engagementRate.toFixed(2)}%`);
      console.log(`- 現在のER率: ${profile.engagementRate || 'N/A'}%`);
      
      if (profile.engagementRate) {
        const difference = engagementRate - profile.engagementRate;
        console.log(`- 差分: ${difference > 0 ? '+' : ''}${difference.toFixed(2)}%`);
      }
    } else {
      console.log('⚠️ ER率を計算できません（投稿数またはフォロワー数が0）');
    }

  } catch (error) {
    console.error('❌ エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkAsuParakoER();