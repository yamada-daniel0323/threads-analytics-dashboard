import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkUsers() {
  try {
    console.log('ユーザーテーブルの内容を確認しています...');
    
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true
      }
    });

    console.log(`総ユーザー数: ${users.length}\n`);

    if (users.length > 0) {
      console.log('全ユーザー:');
      users.forEach((user, index) => {
        console.log(`${index + 1}. ${user.email} - 名前: ${user.name} - ロール: ${user.role} - 作成日: ${user.createdAt}`);
      });
    } else {
      console.log('ユーザーが見つかりません。');
    }

    // 管理者アカウントを特に確認
    const adminUser = await prisma.user.findUnique({
      where: { email: 'admin@example.com' }
    });

    console.log('\n管理者アカウント (admin@example.com) の詳細:');
    if (adminUser) {
      console.log(`ID: ${adminUser.id}`);
      console.log(`メール: ${adminUser.email}`);
      console.log(`名前: ${adminUser.name}`);
      console.log(`ロール: ${adminUser.role}`);
      console.log(`作成日: ${adminUser.createdAt}`);
    } else {
      console.log('管理者アカウントが見つかりません。');
    }

  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkUsers();