import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testCollectionDetail() {
  try {
    console.log('=== 収集履歴詳細テスト ===');
    
    // 特定の収集履歴IDを取得
    const historyId = 'cmfzqo0qy0001uia8xs0hxchh';
    
    // 収集履歴の詳細を取得
    const collectionHistory = await prisma.collectionHistory.findUnique({
      where: { id: historyId },
      include: {
        keywordRef: {
          select: {
            keyword: true
          }
        }
      }
    });

    if (!collectionHistory) {
      console.log('収集履歴が見つかりません');
      return;
    }

    console.log('収集履歴:', {
      id: collectionHistory.id,
      keyword: collectionHistory.keyword,
      status: collectionHistory.status,
      startTime: collectionHistory.startTime,
      endTime: collectionHistory.endTime,
      accountsCollected: collectionHistory.accountsCollected
    });

    // 同じ時間帯に収集されたプロフィールを取得
    const startTime = new Date(collectionHistory.startTime.getTime() - 30 * 60 * 1000);
    const endTime = collectionHistory.endTime 
      ? new Date(collectionHistory.endTime.getTime() + 30 * 60 * 1000)
      : new Date(collectionHistory.startTime.getTime() + 60 * 60 * 1000);

    console.log('検索時間範囲:', {
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString()
    });

    const collectedProfiles = await prisma.threadsProfile.findMany({
      where: {
        AND: [
          {
            createdAt: {
              gte: startTime,
              lte: endTime
            }
          },
          {
            OR: [
              { category: collectionHistory.keyword },
              { category: null }
            ]
          }
        ]
      },
      orderBy: { createdAt: 'desc' },
      take: 10 // 最大10件まで表示
    });

    console.log(`\n=== 収集されたプロフィール (${collectedProfiles.length}件) ===`);
    collectedProfiles.forEach((profile, index) => {
      console.log(`${index + 1}. ${profile.username}`);
      console.log(`   URL: ${profile.url}`);
      console.log(`   フォロワー: ${profile.followers}`);
      console.log(`   カテゴリ: ${profile.category || 'なし'}`);
      console.log(`   作成日時: ${profile.createdAt.toISOString()}`);
      console.log('');
    });

    // 全体のプロフィール数も確認
    const totalProfiles = await prisma.threadsProfile.count();
    console.log(`データベース内の総プロフィール数: ${totalProfiles}`);

  } catch (error) {
    console.error('エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testCollectionDetail();