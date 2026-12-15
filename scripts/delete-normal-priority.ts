import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function deleteNormalPriorityRecords() {
  try {
    console.log('priority = "normal"のレコードを削除中...');
    
    // 削除前の件数確認
    const beforeCount = await prisma.threadsProfile.count({
      where: { priority: 'normal' }
    });
    console.log(`削除前のnormalレコード数: ${beforeCount}件`);
    
    // priority = "normal"のレコードを削除
    const deleteResult = await prisma.threadsProfile.deleteMany({
      where: {
        priority: 'normal'
      }
    });
    
    console.log(`削除完了: ${deleteResult.count}件のレコードを削除しました`);
    
    // 削除後の全体件数確認
    const totalCount = await prisma.threadsProfile.count();
    console.log(`削除後の総レコード数: ${totalCount}件`);
    
    // 残りの優先度別件数確認
    const priorityCounts = await prisma.threadsProfile.groupBy({
      by: ['priority'],
      _count: {
        priority: true
      }
    });
    
    console.log('\n残りの優先度別分布:');
    priorityCounts.forEach(item => {
      console.log(`  ${item.priority}: ${item._count.priority}件`);
    });
    
  } catch (error) {
    console.error('削除エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

deleteNormalPriorityRecords();