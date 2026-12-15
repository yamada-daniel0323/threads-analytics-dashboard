const { PrismaClient } = require('@prisma/client');

async function updateAccountProfiles() {
  const prisma = new PrismaClient();
  
  try {
    console.log('=== アカウントプロフィール情報の更新 ===');
    
    // 最初のアカウントを更新
    const firstAccount = await prisma.threadsProfile.findFirst({
      where: { username: 'lifestyle_maven' }
    });
    
    if (firstAccount) {
      await prisma.threadsProfile.update({
        where: { id: firstAccount.id },
        data: {
          bio: '毎日をもっと豊かに。ライフスタイル、インテリア、美容について発信しています。創業年: 2020年、所在地: 東京都、業種: メディア・コンテンツ、チーム人数: 5-10名'
        }
      });
      console.log('✓ lifestyle_maven のプロフィールを更新しました');
    }
    
    // 2番目のアカウントを更新
    const secondAccount = await prisma.threadsProfile.findFirst({
      where: { username: 'foodie_explorer' }
    });
    
    if (secondAccount) {
      await prisma.threadsProfile.update({
        where: { id: secondAccount.id },
        data: {
          bio: '美味しいものを求めて日本全国を旅しています。グルメ情報、レストランレビューをお届け。創業年: 2019年、所在地: 大阪府、業種: フード・レストラン、チーム人数: 3-5名'
        }
      });
      console.log('✓ foodie_explorer のプロフィールを更新しました');
    }
    
    // 3番目のアカウントを更新
    const thirdAccount = await prisma.threadsProfile.findFirst({
      where: { username: 'fitness_coach_yuki' }
    });
    
    if (thirdAccount) {
      await prisma.threadsProfile.update({
        where: { id: thirdAccount.id },
        data: {
          bio: 'パーソナルトレーナー。健康的な体作りをサポートします。筋トレ、ダイエット、栄養について。創業年: 2021年、所在地: 神奈川県、業種: フィットネス・ヘルスケア、チーム人数: 10-20名'
        }
      });
      console.log('✓ fitness_coach_yuki のプロフィールを更新しました');
    }
    
    console.log('\n=== 更新後のデータ確認 ===');
    const updatedAccounts = await prisma.threadsProfile.findMany({
      where: {
        username: {
          in: ['lifestyle_maven', 'foodie_explorer', 'fitness_coach_yuki']
        }
      },
      select: {
        username: true,
        displayName: true,
        bio: true
      }
    });
    
    updatedAccounts.forEach(account => {
      console.log(`\n--- ${account.username} ---`);
      console.log('表示名:', account.displayName);
      console.log('Bio:', account.bio);
    });
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

updateAccountProfiles();