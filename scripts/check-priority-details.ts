import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkPriorityDetails() {
  try {
    console.log('=== 優先度フィールドの詳細確認 ===\n');
    
    // 全ての優先度の値とその件数を取得
    const priorityStats = await prisma.threadsProfile.groupBy({
      by: ['priority'],
      _count: {
        priority: true
      },
      orderBy: {
        _count: {
          priority: 'desc'
        }
      }
    });

    console.log('優先度別の分布:');
    priorityStats.forEach(stat => {
      console.log(`  ${stat.priority}: ${stat._count.priority}件`);
    });

    console.log('\n');

    // 各優先度の具体的なアカウント例を表示
    for (const stat of priorityStats) {
      console.log(`=== Priority: "${stat.priority}" のアカウント例 ===`);
      
      const accounts = await prisma.threadsProfile.findMany({
        where: { priority: stat.priority },
        select: {
          id: true,
          username: true,
          displayName: true,
          priority: true,
          updatedAt: true
        },
        take: 3,
        orderBy: { updatedAt: 'desc' }
      });

      accounts.forEach((account, index) => {
        console.log(`${index + 1}. @${account.username}`);
        console.log(`   ID: ${account.id}`);
        console.log(`   Priority: "${account.priority}"`);
        console.log(`   Featured状態: ${account.priority === 'high' ? 'ON' : 'OFF'}`);
        console.log(`   更新日時: ${account.updatedAt.toLocaleString('ja-JP')}`);
        console.log('');
      });
    }

    // 最近更新されたアカウントの優先度変更履歴
    console.log('=== 最近更新されたアカウント（優先度順） ===');
    const recentUpdates = await prisma.threadsProfile.findMany({
      select: {
        username: true,
        priority: true,
        updatedAt: true
      },
      orderBy: { updatedAt: 'desc' },
      take: 10
    });

    recentUpdates.forEach((account, index) => {
      console.log(`${index + 1}. @${account.username} - Priority: "${account.priority}" - ${account.updatedAt.toLocaleString('ja-JP')}`);
    });

    console.log('\n=== 確認完了 ===');
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkPriorityDetails();