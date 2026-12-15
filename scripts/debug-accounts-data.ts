import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function debugAccountsData() {
  try {
    console.log('=== ThreadsProfile データの確認 ===');
    
    // 最初の5件のプロファイルを取得
    const profiles = await prisma.threadsProfile.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' }
    });

    console.log(`取得したプロファイル数: ${profiles.length}`);
    console.log('');

    profiles.forEach((profile, index) => {
      console.log(`--- プロファイル ${index + 1} ---`);
      console.log(`ID: ${profile.id}`);
      console.log(`username: ${profile.username}`);
      console.log(`displayName: ${profile.displayName}`);
      console.log(`url: ${profile.url}`);
      console.log(`avatar: ${profile.avatar}`);
      console.log(`bio: ${profile.bio}`);
      console.log(`followers: ${profile.followers}`);
      console.log(`following: ${profile.following}`);
      console.log(`category: ${profile.category}`);
      console.log(`status: ${profile.status}`);
      console.log(`priority: ${profile.priority}`);
      console.log(`createdAt: ${profile.createdAt}`);
      console.log('');
    });

    // displayNameがnullのプロファイル数を確認
    const nullDisplayNameCount = await prisma.threadsProfile.count({
      where: { displayName: null }
    });

    console.log(`displayNameがnullのプロファイル数: ${nullDisplayNameCount}`);

    // 全プロファイル数
    const totalCount = await prisma.threadsProfile.count();
    console.log(`全プロファイル数: ${totalCount}`);

  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugAccountsData();