import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testStarToggleDirectly() {
  try {
    console.log('=== 星アイコン直接データベーステスト ===\n');
    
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

    // 星アイコンをONにする（priority: 'high'）
    console.log('Priority を high に変更中...');
    
    const updatedToHigh = await prisma.threadsProfile.update({
      where: { id: firstAccount.id },
      data: { priority: 'high' }
    });

    console.log('更新完了:');
    console.log(`  新しいPriority: ${updatedToHigh.priority}`);
    console.log(`  Featured状態: ${updatedToHigh.priority === 'high' ? 'ON' : 'OFF'}`);
    console.log(`  更新日時: ${updatedToHigh.updatedAt.toLocaleString('ja-JP')}\n`);

    // 2秒待機
    console.log('2秒待機...');
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 星アイコンをOFFにする（priority: 'normal'）
    console.log('Priority を normal に変更中...');
    
    const updatedToNormal = await prisma.threadsProfile.update({
      where: { id: firstAccount.id },
      data: { priority: 'normal' }
    });

    console.log('更新完了:');
    console.log(`  新しいPriority: ${updatedToNormal.priority}`);
    console.log(`  Featured状態: ${updatedToNormal.priority === 'high' ? 'ON' : 'OFF'}`);
    console.log(`  更新日時: ${updatedToNormal.updatedAt.toLocaleString('ja-JP')}\n`);

    // 最終的に high に戻す（テスト用）
    console.log('テスト用に Priority を high に戻します...');
    
    const finalUpdate = await prisma.threadsProfile.update({
      where: { id: firstAccount.id },
      data: { priority: 'high' }
    });

    console.log('最終状態:');
    console.log(`  Priority: ${finalUpdate.priority}`);
    console.log(`  Featured状態: ${finalUpdate.priority === 'high' ? 'ON' : 'OFF'}`);
    console.log(`  更新日時: ${finalUpdate.updatedAt.toLocaleString('ja-JP')}\n`);

    console.log('✅ データベース直接テスト完了');
    
  } catch (error) {
    console.error('❌ テストエラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testStarToggleDirectly();