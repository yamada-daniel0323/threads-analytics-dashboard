import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function countProfiles() {
  try {
    const totalCount = await prisma.threadsProfile.count();
    console.log(`総レコード数: ${totalCount}`);
    
    // カテゴリ別の件数も確認
    const categoryCount = await prisma.threadsProfile.groupBy({
      by: ['category'],
      _count: {
        id: true
      }
    });
    
    console.log('\nカテゴリ別件数:');
    categoryCount.forEach(item => {
      console.log(`${item.category}: ${item._count.id}件`);
    });
    
  } catch (error) {
    console.error('エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

countProfiles();