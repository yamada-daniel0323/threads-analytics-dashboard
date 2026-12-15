import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkCollectionHistory() {
  try {
    console.log('=== 収集履歴データの確認 ===');
    
    // 総件数を確認
    const totalCount = await prisma.collectionHistory.count();
    console.log(`総収集履歴件数: ${totalCount}`);
    
    if (totalCount > 0) {
      // 最新の10件を取得
      const recentHistory = await prisma.collectionHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          keywordRef: {
            select: {
              keyword: true
            }
          }
        }
      });
      
      console.log('\n=== 最新の収集履歴 ===');
      recentHistory.forEach((item, index) => {
        console.log(`${index + 1}. ID: ${item.id}`);
        console.log(`   キーワード: ${item.keyword}`);
        console.log(`   ステータス: ${item.status}`);
        console.log(`   開始時間: ${item.startTime}`);
        console.log(`   終了時間: ${item.endTime || 'N/A'}`);
        console.log(`   収集数: ${item.accountsCollected}`);
        console.log(`   作成日時: ${item.createdAt}`);
        console.log('');
      });
    } else {
      console.log('収集履歴データが見つかりません。');
    }
    
    // キーワード別の統計
    const keywordStats = await prisma.collectionHistory.groupBy({
      by: ['keywordId'],
      _count: {
        id: true
      },
      _sum: {
        accountsCollected: true
      }
    });
    
    console.log('=== キーワード別統計 ===');
    for (const stat of keywordStats) {
      const keyword = await prisma.keyword.findUnique({
        where: { id: stat.keywordId || 0 },
        select: { keyword: true }
      });
      
      console.log(`キーワードID ${stat.keywordId}: ${keyword?.keyword || 'Unknown'}`);
      console.log(`  実行回数: ${stat._count.id}`);
      console.log(`  総収集数: ${stat._sum.accountsCollected || 0}`);
    }
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkCollectionHistory();