import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function fixPriorityValues() {
  try {
    console.log('=== Priority値の修正開始 ===\n');
    
    // 現在の状態を確認
    const beforeStats = await prisma.threadsProfile.groupBy({
      by: ['priority'],
      _count: {
        priority: true
      }
    });

    console.log('修正前のPriority分布:');
    beforeStats.forEach(stat => {
      console.log(`  ${stat.priority}: ${stat._count.priority}件`);
    });
    console.log('');

    // 不正な値（false）を修正
    const updateResult1 = await prisma.threadsProfile.updateMany({
      where: {
        priority: 'false' as any
      },
      data: {
        priority: 'normal'
      }
    });

    // 不正な値（true）を修正
    const updateResult2 = await prisma.threadsProfile.updateMany({
      where: {
        priority: 'true' as any
      },
      data: {
        priority: 'high'
      }
    });

    const totalUpdated = updateResult1.count + updateResult2.count;

    console.log(`修正されたレコード数: ${totalUpdated}件\n`);

    // 修正後の状態を確認
    const afterStats = await prisma.threadsProfile.groupBy({
      by: ['priority'],
      _count: {
        priority: true
      }
    });

    console.log('修正後のPriority分布:');
    afterStats.forEach(stat => {
      console.log(`  ${stat.priority}: ${stat._count.priority}件`);
    });
    console.log('');

    // 修正されたアカウントの詳細を表示
    if (totalUpdated > 0) {
      const recentlyUpdated = await prisma.threadsProfile.findMany({
        where: {
          priority: 'normal',
          updatedAt: {
            gte: new Date(Date.now() - 60000) // 過去1分以内に更新されたもの
          }
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          priority: true,
          updatedAt: true
        },
        take: 10
      });

      console.log('最近修正されたアカウント:');
      recentlyUpdated.forEach((account, index) => {
        console.log(`${index + 1}. @${account.username || 'unknown'} (${account.displayName || 'N/A'})`);
        console.log(`   Priority: ${account.priority}`);
        console.log(`   更新日時: ${account.updatedAt.toLocaleString('ja-JP')}`);
        console.log('');
      });
    }

    console.log('=== Priority値の修正完了 ===');

  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixPriorityValues();