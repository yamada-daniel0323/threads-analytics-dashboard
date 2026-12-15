import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkThreadsProfiles() {
  try {
    console.log('=== ThreadsProfile データの確認 ===');
    
    // 総件数を確認
    const totalCount = await prisma.threadsProfile.count();
    console.log(`総プロフィール件数: ${totalCount}`);
    
    if (totalCount > 0) {
      // 最新の5件を取得
      const recentProfiles = await prisma.threadsProfile.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5
      });
      
      console.log('\n=== 最新のプロフィール ===');
      recentProfiles.forEach((profile, index) => {
        console.log(`${index + 1}. ユーザー名: ${profile.username}`);
        console.log(`   URL: ${profile.url}`);
        console.log(`   フォロワー数: ${profile.followers.toString()}`);
        console.log(`   最近の投稿数: ${profile.recentPosts}`);
        console.log(`   平均いいね数: ${profile.avgLikes}`);
        console.log(`   引用ツイートあり: ${profile.hasQuoteTweets}`);
        console.log(`   リプライあり: ${profile.hasReplies}`);
        console.log(`   カテゴリ: ${profile.category || 'N/A'}`);
        console.log(`   作成日時: ${profile.createdAt}`);
        console.log(`   更新日時: ${profile.updatedAt}`);
        console.log('');
      });
      
      // 統計情報
      const stats = await prisma.threadsProfile.aggregate({
        _avg: {
          recentPosts: true,
          avgLikes: true
        },
        _max: {
          followers: true,
          recentPosts: true,
          avgLikes: true
        },
        _min: {
          followers: true,
          recentPosts: true,
          avgLikes: true
        }
      });
      
      console.log('=== 統計情報 ===');
      console.log(`平均投稿数: ${stats._avg.recentPosts?.toFixed(2) || 0}`);
      console.log(`平均いいね数: ${stats._avg.avgLikes?.toFixed(2) || 0}`);
      console.log(`最大フォロワー数: ${stats._max.followers?.toString() || 0}`);
      console.log(`最小フォロワー数: ${stats._min.followers?.toString() || 0}`);
      console.log(`最大投稿数: ${stats._max.recentPosts || 0}`);
      console.log(`最小投稿数: ${stats._min.recentPosts || 0}`);
      
    } else {
      console.log('プロフィールデータが見つかりません。');
    }
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkThreadsProfiles();