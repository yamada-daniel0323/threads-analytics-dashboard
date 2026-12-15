import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function debugUSAHistory() {
  try {
    console.log('=== 「米国」収集履歴の詳細調査 ===');
    
    // 「米国」の履歴を全て取得
    const histories = await prisma.collectionHistory.findMany({
      where: { keyword: '米国' },
      orderBy: { createdAt: 'desc' },
      include: { keywordRef: true }
    });
    
    console.log(`「米国」の収集履歴件数: ${histories.length}`);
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
      console.log(`   Duration: ${h.duration || 'N/A'}ms`);
      console.log(`   Error: ${h.errorMessage || 'N/A'}`);
      console.log('');
    });
    
    // 同じJobIDがあるかチェック
    const jobIds = histories.map(h => h.jobId).filter(Boolean);
    const duplicateJobIds = jobIds.filter((id, index) => jobIds.indexOf(id) !== index);
    
    if (duplicateJobIds.length > 0) {
      console.log('重複JobID:', duplicateJobIds);
    } else {
      console.log('JobIDの重複なし');
    }
    
    // 同じ時間帯の履歴があるかチェック
    console.log('=== 時間帯の重複チェック ===');
    for (let i = 0; i < histories.length - 1; i++) {
      const current = histories[i];
      const next = histories[i + 1];
      
      if (current.startTime && next.startTime) {
        const timeDiff = Math.abs(current.startTime.getTime() - next.startTime.getTime());
        const timeDiffMinutes = timeDiff / (1000 * 60);
        
        console.log(`履歴${i+1}と履歴${i+2}の時間差: ${timeDiffMinutes.toFixed(2)}分`);
        
        if (timeDiffMinutes < 5) {
          console.log(`⚠️ 5分以内の重複実行を検出!`);
          console.log(`  履歴${i+1}: ${current.startTime} (${current.status}, ${current.accountsCollected}件)`);
          console.log(`  履歴${i+2}: ${next.startTime} (${next.status}, ${next.accountsCollected}件)`);
        }
      }
    }
    
    // 最近の実行パターンを分析
    console.log('=== 実行パターン分析 ===');
    const recentHistories = histories.slice(0, 5);
    recentHistories.forEach((h, i) => {
      const status = h.status;
      const collected = h.accountsCollected;
      const duration = h.duration ? `${(h.duration / 1000).toFixed(1)}秒` : 'N/A';
      
      console.log(`${i+1}. ${h.startTime?.toLocaleString('ja-JP')} - ${status} (${collected}件, ${duration})`);
    });
    
  } catch (error) {
    console.error('調査エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugUSAHistory();