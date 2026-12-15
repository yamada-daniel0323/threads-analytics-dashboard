import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function investigateUSADuplicates() {
  try {
    console.log('=== 米国キーワードの詳細調査 ===');
    
    // 米国キーワードの最新履歴を取得
    const usaHistory = await prisma.collectionHistory.findMany({
      where: { keyword: '米国' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        jobId: true,
        keyword: true,
        status: true,
        executionType: true,
        startTime: true,
        endTime: true,
        createdAt: true,
        accountsCollected: true,
        priority: true,
        keywordId: true
      }
    });
    
    console.log(`米国キーワードの履歴（${usaHistory.length}件）:`);
    usaHistory.forEach((record, index) => {
      console.log(`${index + 1}. ID: ${record.id}`);
      console.log(`   JobID: ${record.jobId || 'N/A'}`);
      console.log(`   ステータス: ${record.status}`);
      console.log(`   実行タイプ: ${record.executionType}`);
      console.log(`   キーワードID: ${record.keywordId}`);
      console.log(`   開始時間: ${record.startTime.toISOString()}`);
      console.log(`   終了時間: ${record.endTime ? record.endTime.toISOString() : 'N/A'}`);
      console.log(`   作成時間: ${record.createdAt.toISOString()}`);
      console.log(`   収集数: ${record.accountsCollected}`);
      console.log(`   優先度: ${record.priority}`);
      console.log('');
    });

    // 時間差を計算
    if (usaHistory.length >= 2) {
      const latest = usaHistory[0];
      const previous = usaHistory[1];
      const timeDiff = new Date(latest.createdAt).getTime() - new Date(previous.createdAt).getTime();
      console.log(`最新2件の時間差: ${Math.round(timeDiff / 1000)}秒 (${Math.round(timeDiff / 60000)}分)`);
    }

    // 同じjobIdがあるかチェック
    const jobIds = usaHistory.map(h => h.jobId).filter(Boolean);
    const duplicateJobIds = jobIds.filter((id, index) => jobIds.indexOf(id) !== index);
    if (duplicateJobIds.length > 0) {
      console.log('重複JobID:', duplicateJobIds);
    }

    // 今日の全ての履歴を確認
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todayHistory = await prisma.collectionHistory.findMany({
      where: {
        createdAt: {
          gte: today
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        keyword: true,
        executionType: true,
        status: true,
        createdAt: true,
        accountsCollected: true
      }
    });

    console.log('\n=== 今日の全履歴（最新20件）===');
    todayHistory.forEach((record, index) => {
      console.log(`${index + 1}. ${record.keyword} | ${record.executionType} | ${record.status} | ${record.createdAt.toLocaleString('ja-JP')} | 収集: ${record.accountsCollected}`);
    });

  } catch (error) {
    console.error('調査中にエラーが発生:', error);
  } finally {
    await prisma.$disconnect();
  }
}

investigateUSADuplicates();