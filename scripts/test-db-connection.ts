import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testConnection() {
  try {
    console.log('データベース接続をテストしています...');
    
    // シンプルなクエリを実行
    const result = await prisma.$queryRaw`SELECT 1 as test`;
    console.log('✅ データベース接続成功:', result);
    
    // アカウント数を確認
    const accountCount = await prisma.threadsProfile.count();
    console.log(`✅ アカウント数: ${accountCount}`);
    
    // 注目アカウント数を確認
    const featuredCount = await prisma.threadsProfile.count({
      where: { priority: 'high' }
    });
    console.log(`✅ 注目アカウント数: ${featuredCount}`);
    
  } catch (error) {
    console.error('❌ データベース接続エラー:', error);
    if (error instanceof Error) {
      console.error('エラーメッセージ:', error.message);
      console.error('エラースタック:', error.stack);
    }
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();