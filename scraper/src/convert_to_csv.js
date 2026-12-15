/**
 * データセットディレクトリからJSONファイルを読み込み、CSVに変換するスクリプト
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// __dirnameの代わりに現在のファイルのディレクトリパスを取得
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// データセットディレクトリとCSVファイルのパス
const datasetDir = path.join(__dirname, 'storage', 'datasets', 'default');
const csvFilePath = path.join(__dirname, 'threads_profiles.csv');
const txtFilePath = path.join(__dirname, 'threads_profiles.txt');

// 既存のファイルを削除
if (fs.existsSync(csvFilePath)) {
  fs.unlinkSync(csvFilePath);
  console.log(`既存のCSVファイルを削除しました: ${csvFilePath}`);
}

if (fs.existsSync(txtFilePath)) {
  fs.unlinkSync(txtFilePath);
  console.log(`既存のテキストファイルを削除しました: ${txtFilePath}`);
}

try {
  // データセットディレクトリからJSONファイルを読み込む
  const files = fs.readdirSync(datasetDir).filter(file => file.endsWith('.json'));
  console.log(`${files.length}件のJSONファイルを読み込みます`);
  
  // プロフィールデータを格納するマップ（ユーザー名をキーとして使用）
  const profileMap = new Map();
  
  // 各JSONファイルを読み込む
  for (const file of files) {
    const filePath = path.join(datasetDir, file);
    try {
      const fileContent = fs.readFileSync(filePath, 'utf8');
      const profile = JSON.parse(fileContent);
      
      // ユーザー名をキーとして使用し、重複を自動的に排除
      profileMap.set(profile.username, profile);
    } catch (e) {
      console.error(`ファイル ${file} の解析中にエラーが発生しました: ${e.message}`);
    }
  }
  
  // マップから一意なプロフィールの配列を取得
  const uniqueProfiles = Array.from(profileMap.values());
  
  console.log(`${uniqueProfiles.length}件の一意なプロフィールを処理します`);
  
  // CSVヘッダー
  let csvContent = 'ユーザー名,URL,フォロワー数,3日以内の投稿数,平均いいね数,ビジネス情報発信,1週間以内の引用投稿,リプライへの返信\n';
  
  // CSVデータ行
  for (const profile of uniqueProfiles) {
    // 各フィールドをダブルクォートで囲んで、カンマを含む日本語テキストを正しく処理
    const row = [
      `"${profile.username}"`,
      `"${profile.url}"`,
      profile.followersCount,
      profile.recentPostsCount,
      profile.avgLikes,
      `"${profile.isBusinessAccount ? 'はい' : 'いいえ'}"`,
      `"${profile.hasQuotePostInLastWeek ? 'はい' : 'いいえ'}"`,
      `"${profile.hasReplyToReply ? 'はい' : 'いいえ'}"` 
    ];
    csvContent += row.join(',') + '\n';
  }
  
  // CSVファイルに書き込む（BOMを追加してUTF-8エンコーディングを明示）
  fs.writeFileSync(csvFilePath, '\uFEFF' + csvContent, 'utf8');
  console.log(`CSVファイルを作成しました: ${csvFilePath} (UTF-8 with BOM)`);
  
  // テキストファイルとしても保存
  fs.writeFileSync(txtFilePath, '\uFEFF' + csvContent, 'utf8');
  console.log(`テキストファイルも作成しました: ${txtFilePath} (UTF-8 with BOM)`);
  
} catch (error) {
  console.error(`エラーが発生しました: ${error.message}`);
}