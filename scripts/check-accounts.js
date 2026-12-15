const { PrismaClient } = require('@prisma/client');

async function checkAccounts() {
  const prisma = new PrismaClient();
  
  try {
    console.log('=== アカウントデータの確認 ===');
    const accounts = await prisma.threadsProfile.findMany({
      take: 5,
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        category: true,
        followers: true
      }
    });
    
    accounts.forEach((account, index) => {
      console.log(`\n--- アカウント ${index + 1} ---`);
      console.log('ID:', account.id);
      console.log('ユーザー名:', account.username);
      console.log('表示名:', account.displayName);
      console.log('Bio:', account.bio);
      console.log('カテゴリ:', account.category);
      console.log('フォロワー数:', account.followers);
    });
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkAccounts();