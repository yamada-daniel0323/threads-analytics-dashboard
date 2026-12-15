import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkDatabase() {
  try {
    console.log('データベースの内容を確認しています...');
    
    const count = await prisma.threadsProfile.count();
    console.log(`総プロファイル数: ${count}`);
    
    if (count > 0) {
      const profiles = await prisma.threadsProfile.findMany({
        take: 5,
        orderBy: { followers: 'desc' }
      });
      
      console.log('\n上位5件のプロファイル:');
      profiles.forEach((profile: any, index: number) => {
        console.log(`${index + 1}. ${profile.username} - フォロワー: ${profile.followers.toString()}`);
      });
    }
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkDatabase();