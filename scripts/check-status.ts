import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkStatus() {
  try {
    // 全レコード数
    const totalCount = await prisma.threadsProfile.count();
    console.log(`総レコード数: ${totalCount}`);
    
    // ステータス別の件数
    const statusCount = await prisma.threadsProfile.groupBy({
      by: ['status'],
      _count: {
        id: true
      }
    });
    
    console.log('\nステータス別件数:');
    statusCount.forEach(item => {
      console.log(`${item.status}: ${item._count.id}件`);
    });
    
    // PUBLISHEDステータスのレコード数
    const publishedCount = await prisma.threadsProfile.count({
      where: { status: 'PUBLISHED' }
    });
    console.log(`\nPUBLISHEDステータスのレコード数: ${publishedCount}`);
    
    // 最初の5件のstatusを確認
    const sampleRecords = await prisma.threadsProfile.findMany({
      take: 5,
      select: {
        username: true,
        status: true
      }
    });
    
    console.log('\n最初の5件のステータス:');
    sampleRecords.forEach((record, index) => {
      console.log(`${index + 1}. ${record.username}: ${record.status}`);
    });
    
  } catch (error) {
    console.error('エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkStatus();