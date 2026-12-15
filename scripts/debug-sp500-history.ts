import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function debugSP500History() {
  try {
    console.log('=== S&P 500 収集履歴の詳細調査 ===');
    
    // S&P 500の履歴を全て取得
    const histories = await prisma.collectionHistory.findMany({
      where: { keyword: 'S&P 500' },
      orderBy: { createdAt: 'desc' },
      include: { keywordRef: true }
    });
    
    console.log(`S&P 500の収集履歴件数: ${histories.length}`);
    console.log('');
    
    histories.forEach((h, i) => {
      console.log(`${i+1}. ID: ${h.id}`);
      console.log(`   JobID: ${h.jobId || 'N/A'}`);
      console.log(`   Status: ${h.status}`);
      console.log(`   Created: ${h.createdAt}`);
      console.log(`   Started: ${h.startTime}`);
      console.log(`   Ended: ${h.endTime || 'N/A'}`);
      console.log(`   Collected: ${h.accountsCollected}`);
      console.log(`   ExecutionType: ${h.executionType}`);
      console.log(`   KeywordId: ${h.keywordId}`);
      console.log('');
    });
    
    // 同じJobIDがあるかチェック
    const jobIds = histories.map(h => h.jobId).filter(Boolean);
    const duplicateJobIds = jobIds.filter((id, index) => jobIds.indexOf(id) !== index);
    
    if (duplicateJobIds.length > 0) {
      console.log('重複JobID:', duplicateJobIds);
    }
    
    // 同じ時間帯の履歴があるかチェック
    console.log('=== 時間帯の重複チェック ===');
    for (let i = 0; i < histories.length - 1; i++) {
      const current = histories[i];
      const next = histories[i + 1];
      
      const timeDiff = Math.abs(current.createdAt.getTime() - next.createdAt.getTime());
      if (timeDiff < 60000) { // 1分以内
        console.log(`重複の可能性: ${current.id} と ${next.id} (時間差: ${timeDiff}ms)`);
      }
    }
    
  } catch (error) {
    console.error('エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugSP500History();