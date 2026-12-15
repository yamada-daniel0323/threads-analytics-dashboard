const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkAvatars() {
  try {
    const profiles = await prisma.threadsProfile.findMany({
      select: {
        username: true,
        displayName: true,
        avatar: true,
        createdAt: true
      },
      orderBy: { createdAt: 'desc' },
      take: 5
    });
    
    console.log('最新の5件のプロフィール:');
    profiles.forEach((profile, index) => {
      console.log(`${index + 1}. ユーザー名: ${profile.username}`);
      console.log(`   表示名: ${profile.displayName || 'なし'}`);
      console.log(`   アバター: ${profile.avatar || 'なし'}`);
      console.log(`   作成日: ${profile.createdAt}`);
      console.log('---');
    });

    // 特定のユーザーを検索
    const specificUser = await prisma.threadsProfile.findFirst({
      where: {
        username: {
          contains: 'all_in_ethereum'
        }
      },
      select: {
        username: true,
        displayName: true,
        avatar: true,
        createdAt: true
      }
    });

    if (specificUser) {
      console.log('\n@all_in_ethereum ユーザーの情報:');
      console.log(`ユーザー名: ${specificUser.username}`);
      console.log(`表示名: ${specificUser.displayName || 'なし'}`);
      console.log(`アバター: ${specificUser.avatar || 'なし'}`);
      console.log(`作成日: ${specificUser.createdAt}`);
    } else {
      console.log('\n@all_in_ethereum ユーザーが見つかりませんでした');
    }

  } catch (error) {
    console.error('エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkAvatars();