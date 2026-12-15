import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testFeaturedToggle() {
  try {
    console.log('=== 注目機能テスト ===\n');
    
    // 最初のアカウントを取得
    const firstAccount = await prisma.threadsProfile.findFirst({
      select: {
        id: true,
        username: true,
        priority: true,
        updatedAt: true
      }
    });

    if (!firstAccount) {
      console.log('テスト用のアカウントが見つかりません');
      return;
    }

    console.log('テスト対象アカウント:');
    console.log(`  ID: ${firstAccount.id}`);
    console.log(`  Username: @${firstAccount.username}`);
    console.log(`  現在のPriority: ${firstAccount.priority}`);
    console.log(`  最終更新: ${firstAccount.updatedAt.toLocaleString('ja-JP')}\n`);

    // 注目状態をトグル（現在がnormalならhighに、highならnormalに）
    const newPriority = firstAccount.priority === 'high' ? 'normal' : 'high';
    
    console.log(`Priority を ${firstAccount.priority} から ${newPriority} に変更中...`);
    
    const updatedAccount = await prisma.threadsProfile.update({
      where: { id: firstAccount.id },
      data: { priority: newPriority }
    });

    console.log('更新完了:');
    console.log(`  新しいPriority: ${updatedAccount.priority}`);
    console.log(`  更新日時: ${updatedAccount.updatedAt.toLocaleString('ja-JP')}\n`);

    // 現在の注目アカウント数を確認
    const featuredCount = await prisma.threadsProfile.count({
      where: { priority: 'high' }
    });

    console.log(`現在の注目アカウント数: ${featuredCount}件`);

    // 注目アカウント一覧を表示
    if (featuredCount > 0) {
      const featuredAccounts = await prisma.threadsProfile.findMany({
        where: { priority: 'high' },
        select: {
          id: true,
          username: true,
          displayName: true,
          priority: true,
          updatedAt: true
        },
        take: 5
      });

      console.log('\n注目アカウント一覧:');
      featuredAccounts.forEach((account, index) => {
        console.log(`${index + 1}. @${account.username || 'unknown'} (${account.displayName || 'N/A'})`);
        console.log(`   Priority: ${account.priority}`);
        console.log(`   更新日時: ${account.updatedAt.toLocaleString('ja-JP')}`);
      });
    }

    console.log('\n=== テスト完了 ===');

  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testFeaturedToggle();