import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkScheduledExecutions() {
  try {
    console.log('=== スケジュール実行記録の確認 ===');

    // executionType が 'scheduled' の履歴件数
    const scheduledCount = await prisma.collectionHistory.count({
      where: { executionType: 'scheduled' }
    });
    console.log(`scheduled の履歴件数: ${scheduledCount}`);

    // 直近20件の履歴から executionType を一覧出力
    const recent = await prisma.collectionHistory.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        keyword: true,
        status: true,
        executionType: true,
        startTime: true,
        endTime: true,
        accountsCollected: true,
      },
    });

    if (recent.length === 0) {
      console.log('履歴が見つかりません。');
    } else {
      console.log('\n=== 直近20件の実行タイプ一覧 ===');
      for (const item of recent) {
        console.log(
          `${item.id} | keyword: ${item.keyword} | status: ${item.status} | type: ${item.executionType} | ` +
          `start: ${item.startTime.toISOString()} | end: ${item.endTime ? item.endTime.toISOString() : 'N/A'} | collected: ${item.accountsCollected}`
        );
      }
    }

    // スケジュール設定済みのキーワード一覧
    const schedKeywords = await prisma.keyword.findMany({
      where: { isActive: true, schedule: { in: ['daily', 'weekly', 'monthly'] } },
      select: { id: true, keyword: true, schedule: true, lastExecution: true }
    });
    console.log('\n=== アクティブなスケジュール対象キーワード ===');
    if (schedKeywords.length === 0) {
      console.log('対象キーワードなし');
    } else {
      schedKeywords.forEach(k => {
        console.log(
          `ID=${k.id} | ${k.keyword} | schedule=${k.schedule} | lastExecution=${k.lastExecution ? k.lastExecution.toISOString() : '未実行'}`
        );
      });
    }
  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkScheduledExecutions();