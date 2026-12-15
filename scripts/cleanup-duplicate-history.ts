/**
 * 収集履歴の重複データをクリーンアップするスクリプト
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== 収集履歴重複データクリーンアップ開始 ===');

  try {
    // 1. jobId重複チェック
    console.log('\n1. jobId重複チェック...');
    const allRecords = await prisma.collectionHistory.findMany({
      where: {
        jobId: {
          not: null
        }
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    const jobIdMap = new Map<string, any>();
    const duplicateJobIds: any[] = [];

    allRecords.forEach(record => {
      if (record.jobId && jobIdMap.has(record.jobId)) {
        duplicateJobIds.push(record);
      } else if (record.jobId) {
        jobIdMap.set(record.jobId, record);
      }
    });

    console.log(`jobId重複レコード数: ${duplicateJobIds.length}`);
    
    if (duplicateJobIds.length > 0) {
      console.log('重複jobIdレコード:');
      duplicateJobIds.forEach(record => {
        console.log(`- ID: ${record.id}, JobID: ${record.jobId}, キーワード: ${record.keyword}`);
      });

      // 重複jobIdレコードを削除（古いものを残す）
      const idsToDelete = duplicateJobIds.map(r => r.id);
      console.log(`\n重複jobIdレコードを削除中... (${idsToDelete.length}件)`);
      
      const deleteResult = await prisma.collectionHistory.deleteMany({
        where: {
          id: {
            in: idsToDelete
          }
        }
      });
      console.log(`削除完了: ${deleteResult.count}件`);
    }

    // 2. キーワード・実行タイプ・時間重複チェック
    console.log('\n2. キーワード・実行タイプ・時間重複チェック...');
    const remainingRecords = await prisma.collectionHistory.findMany({
      orderBy: {
        createdAt: 'asc'
      }
    });

    const timeToleranceMs = 5 * 60 * 1000; // 5分
    const duplicateTimeRecords: any[] = [];
    const processedKeys = new Set();

    for (let i = 0; i < remainingRecords.length; i++) {
      const record = remainingRecords[i];
      const key = `${record.keyword}-${record.executionType}`;
      
      if (processedKeys.has(key)) {
        continue;
      }

      // 同じキーワード・実行タイプで時間が近いレコードを探す
      const similarRecords = remainingRecords.filter((r, index) => {
        if (index <= i) return false; // 既に処理済み
        if (r.keyword !== record.keyword || r.executionType !== record.executionType) return false;
        
        const timeDiff = Math.abs(r.startTime.getTime() - record.startTime.getTime());
        return timeDiff <= timeToleranceMs;
      });

      if (similarRecords.length > 0) {
        duplicateTimeRecords.push(...similarRecords);
        console.log(`時間重複検出: キーワード="${record.keyword}", 実行タイプ="${record.executionType}"`);
        console.log(`- 基準: ${record.startTime} (ID: ${record.id})`);
        similarRecords.forEach(r => {
          console.log(`- 重複: ${r.startTime} (ID: ${r.id})`);
        });
      }

      processedKeys.add(key);
    }

    if (duplicateTimeRecords.length > 0) {
      console.log(`\n時間重複レコードを削除中... (${duplicateTimeRecords.length}件)`);
      const timeIdsToDelete = duplicateTimeRecords.map(r => r.id);
      
      const deleteTimeResult = await prisma.collectionHistory.deleteMany({
        where: {
          id: {
            in: timeIdsToDelete
          }
        }
      });
      console.log(`削除完了: ${deleteTimeResult.count}件`);
    }

    // 3. 最終状態確認
    console.log('\n3. 最終状態確認...');
    const finalCount = await prisma.collectionHistory.count();
    console.log(`残存レコード数: ${finalCount}`);

    const recentRecords = await prisma.collectionHistory.findMany({
      take: 5,
      orderBy: {
        createdAt: 'desc'
      }
    });

    console.log('\n最新5件:');
    recentRecords.forEach(record => {
      console.log(`- ID: ${record.id}, キーワード: ${record.keyword}, タイプ: ${record.executionType}, 時間: ${record.startTime}, JobID: ${record.jobId}`);
    });

    console.log('\n=== クリーンアップ完了 ===');

  } catch (error) {
    console.error('クリーンアップエラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();