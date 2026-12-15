import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';

const prisma = new PrismaClient();

async function importCsvData() {
  try {
    console.log('CSVデータのインポートを開始します...');

    // CSVファイルのパスを設定
    const csvPath = path.join(process.cwd(), 'scraper', 'data', 'threads_profiles_new.csv');
    
    // ファイルの存在確認
    if (!fs.existsSync(csvPath)) {
      console.error('CSVファイルが見つかりません:', csvPath);
      return;
    }

    // CSVファイルを読み込み
    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    
    // CSVをパース
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    console.log(`${records.length}件のレコードが見つかりました`);
    
    // 最初のレコードをデバッグ出力
    if (records.length > 0) {
      console.log('最初のレコード:', records[0]);
      console.log('利用可能なカラム:', Object.keys(records[0] as object));
      
      // キーの詳細を確認
      Object.keys(records[0] as object).forEach((key: string) => {
        console.log(`キー: "${key}" (長さ: ${key.length}, 文字コード: ${Array.from(key).map(c => c.charCodeAt(0)).join(', ')})`);
      });
    }

    // 既存のデータをクリア（オプション）
    console.log('既存のプロファイルデータをクリアしています...');
    await prisma.threadsProfile.deleteMany();

    // データを変換してインポート（空のユーザー名をフィルタリング）
    console.log('全レコードをチェック:');
    records.forEach((record: any, index: number) => {
      console.log(`レコード ${index}:`, record);
    });

    // 実際のキーを取得
    const usernameKey = Object.keys(records[0] as object).find((key: string) => key.includes('ユーザー名')) || 'ユーザー名';
    const urlKey = Object.keys(records[0] as object).find((key: string) => key.includes('URL')) || 'URL';
    const followersKey = Object.keys(records[0] as object).find((key: string) => key.includes('フォロワー数')) || 'フォロワー数';
    const recentPostsKey = Object.keys(records[0] as object).find((key: string) => key.includes('3日以内')) || '3日以内の投稿数';
    const avgLikesKey = Object.keys(records[0] as object).find((key: string) => key.includes('平均いいね数')) || '平均いいね数';
    const quoteTweetsKey = Object.keys(records[0] as object).find((key: string) => key.includes('引用投稿')) || '1週間以内の引用投稿';
    const repliesKey = Object.keys(records[0] as object).find((key: string) => key.includes('リプライ')) || 'リプライへの返信';

    console.log('使用するキー:', { usernameKey, urlKey, followersKey, recentPostsKey, avgLikesKey, quoteTweetsKey, repliesKey });

    const profiles = records
      .filter((record: any, index: number) => {
        const username = record[usernameKey] || '';
        console.log(`レコード ${index} のユーザー名チェック: "${username}"`);
        return username.trim() !== '';
      })
      .map((record: any) => ({
        username: record[usernameKey] || '',
        url: record[urlKey] || '',
        followers: BigInt(record[followersKey] || '0'),
        recentPosts: parseInt(record[recentPostsKey] || '0'),
        avgLikes: parseFloat(record[avgLikesKey] || '0'),
        hasQuoteTweets: (record[quoteTweetsKey] || '') === 'はい',
        hasReplies: (record[repliesKey] || '') === 'はい',
        category: null,
      }));

    console.log(`フィルタリング後: ${profiles.length}件のプロファイル`);

    // バッチでデータを挿入
    console.log('データベースにデータを挿入しています...');
    const batchSize = 100;
    for (let i = 0; i < profiles.length; i += batchSize) {
      const batch = profiles.slice(i, i + batchSize);
      try {
        await prisma.threadsProfile.createMany({
          data: batch,
        });
        console.log(`${Math.min(i + batchSize, profiles.length)}/${profiles.length} 件処理完了`);
      } catch (error) {
        console.log(`バッチ ${i}-${Math.min(i + batchSize, profiles.length)} でエラーが発生しました:`, error);
        // 個別に挿入を試行
        for (const profile of batch) {
          try {
            await prisma.threadsProfile.create({
              data: profile,
            });
          } catch (individualError) {
            console.log(`プロファイル ${profile.username} の挿入に失敗:`, individualError);
          }
        }
      }
    }

    console.log('CSVデータのインポートが完了しました！');
    
    // 統計情報を表示
    const totalCount = await prisma.threadsProfile.count();
    console.log(`データベースに ${totalCount} 件のプロファイルが保存されました`);

  } catch (error) {
    console.error('インポート中にエラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// スクリプトを直接実行（ESM対応）: 非同期IIFEで呼び出し
(async () => {
  await importCsvData();
})();

export { importCsvData };