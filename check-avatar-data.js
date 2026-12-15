const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkAvatarData() {
  try {
    console.log('ThreadsProfileテーブルのavatarデータを確認中...');
    
    // avatarフィールドがnullでないレコードを取得
    const profilesWithAvatar = await prisma.threadsProfile.findMany({
      where: {
        avatar: {
          not: null
        }
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatar: true
      },
      take: 10
    });

    console.log(`avatarデータがあるプロファイル数: ${profilesWithAvatar.length}`);
    
    if (profilesWithAvatar.length > 0) {
      console.log('\n最初の5件のavatarデータ:');
      profilesWithAvatar.slice(0, 5).forEach((profile, index) => {
        console.log(`${index + 1}. ${profile.username} (${profile.displayName})`);
        console.log(`   Avatar: ${profile.avatar}`);
        console.log('');
      });
    }

    // UserFavoriteテーブルも確認
    const favoritesWithAvatar = await prisma.userFavorite.findMany({
      include: {
        profile: {
          select: {
            username: true,
            displayName: true,
            avatar: true
          }
        }
      },
      take: 5
    });

    console.log(`\nマイリストに登録されているプロファイル数: ${favoritesWithAvatar.length}`);
    
    if (favoritesWithAvatar.length > 0) {
      console.log('\nマイリストのプロファイルのavatarデータ:');
      favoritesWithAvatar.forEach((favorite, index) => {
        console.log(`${index + 1}. ${favorite.profile.username} (${favorite.profile.displayName})`);
        console.log(`   Avatar: ${favorite.profile.avatar || 'なし'}`);
        console.log('');
      });
    }

  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkAvatarData();