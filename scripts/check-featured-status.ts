import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkFeaturedStatus() {
  try {
    console.log('=== 注目機能の状態確認 ===\n');
    
    // 全アカウントのpriorityフィールドの状態を確認
    const accounts = await prisma.threadsProfile.findMany({
      select: {
        id: true,
        username: true,
        displayName: true,
        priority: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: {
        updatedAt: 'desc'
      },
      take: 20
    });

    console.log(`総アカウント数: ${accounts.length}\n`);

    // priorityフィールドの分布を確認
    const priorityStats = await prisma.threadsProfile.groupBy({
      by: ['priority'],
      _count: {
        priority: true
      }
    });

    console.log('Priority分布:');
    priorityStats.forEach(stat => {
      console.log(`  ${stat.priority}: ${stat._count.priority}件`);
    });
    console.log('');

    // 最近更新されたアカウントの詳細
    console.log('最近更新されたアカウント (上位10件):');
    accounts.slice(0, 10).forEach((account, index) => {
      const featured = account.priority === 'high';
      console.log(`${index + 1}. @${account.username || 'unknown'}`);
      console.log(`   名前: ${account.displayName || 'N/A'}`);
      console.log(`   Priority: ${account.priority}`);
      console.log(`   Featured: ${featured ? 'はい' : 'いいえ'}`);
      console.log(`   更新日時: ${account.updatedAt.toLocaleString('ja-JP')}`);
      console.log('');
    });

    // 注目アカウント（priority = 'high'）の一覧
    const featuredAccounts = await prisma.threadsProfile.findMany({
      where: {
        priority: 'high'
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        updatedAt: true
      },
      orderBy: {
        updatedAt: 'desc'
      }
    });

    console.log(`注目アカウント (priority = 'high'): ${featuredAccounts.length}件`);
    featuredAccounts.forEach((account, index) => {
      console.log(`${index + 1}. @${account.username || 'unknown'} (${account.displayName || 'N/A'})`);
    });

  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkFeaturedStatus();