/**
 * スクレイピングAPIサービス
 * 管理者サイドからThreadsスクレイピングAPIを実行するためのサービス
 */

import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs/promises';

const SCRAPER_PATH = process.env.SCRAPER_PATH || path.join(process.cwd(), 'scraper');

/**
 * スクレイピングジョブを実行
 * @param {string} keyword - 検索キーワード
 * @param {Object} options - オプション設定
 * @returns {Promise<Object>} 実行結果
 */
export async function runScrapingJob(keyword, options = {}) {
  return new Promise(async (resolve, reject) => {
    console.log(`スクレイピングジョブを開始: キーワード="${keyword}"`);
    
    try {
      // Apifyの入力ファイルを作成
      const inputData = {
        searchKeyword: keyword,
        startUrls: Array.isArray(options.startUrls) && options.startUrls.length > 0
          ? options.startUrls.map((u) => ({ url: typeof u === 'string' ? u : u.url }))
          : [{ url: `https://www.threads.net/search?q=${encodeURIComponent(keyword)}` }],
        maxProfiles: typeof options.maxProfiles === 'number' ? options.maxProfiles : undefined,
        preferredLanguage: typeof options.language === 'string' ? options.language : 'ja'
      };
      
      const inputPath = path.join(SCRAPER_PATH, 'storage', 'key_value_stores', 'default', 'INPUT.json');
      
      // ディレクトリを作成
      await fs.mkdir(path.dirname(inputPath), { recursive: true });
      
      // 入力ファイルを書き込み
      await fs.writeFile(inputPath, JSON.stringify(inputData, null, 2));
      
      console.log(`入力ファイルを作成: ${inputPath}`, inputData);
    } catch (error) {
      console.error('入力ファイルの作成エラー:', error);
      return reject({
        success: false,
        error: error.message,
        keyword: keyword,
        timestamp: new Date().toISOString()
      });
    }
    
    // 環境変数を設定
    const storageDir = path.join(SCRAPER_PATH, 'storage');
    const env = {
      ...process.env,
      SEARCH_KEYWORD: keyword,
      ...(options.maxProfiles ? { MAX_PROFILES: String(options.maxProfiles) } : {}),
      // 言語フィルタ（指定がなければ日本語をデフォルトに）
      ...(options.language ? { LANG_FILTER: String(options.language) } : { LANG_FILTER: 'ja' }),
      NODE_ENV: 'production',
      APIFY_LOCAL_STORAGE_DIR: storageDir,
      CRAWLEE_STORAGE_DIR: storageDir,
      // Playwright 1.54 の環境では Chromium が headless shell のみの場合があるため、デフォルトでヘッドレスにする
      HEADLESS: process.env.HEADLESS ?? 'true',
      // バルク実行時のトリガー表示用にジョブIDプレフィックスを渡す
      ...(options.source === 'run_all_active' ? { JOB_ID_PREFIX: 'bulk_all' } : {})
    };

    // スクレイピングプロセスを起動
    const scraperProcess = spawn('node', ['src/main.js'], {
      cwd: SCRAPER_PATH,
      env: env,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    // 標準出力を収集
    scraperProcess.stdout.on('data', (data) => {
      const output = data.toString();
      stdout += output;
      console.log(`[SCRAPER] ${output.trim()}`);
    });

    // エラー出力を収集
    scraperProcess.stderr.on('data', (data) => {
      const error = data.toString();
      stderr += error;
      console.error(`[SCRAPER ERROR] ${error.trim()}`);
    });

    // プロセス終了時の処理
    scraperProcess.on('close', async (code) => {
      console.log(`スクレイピングプロセスが終了: コード=${code}`);
      
      try {
        // 結果ファイルを読み込み
        const results = await getScrapingResults();
        
        resolve({
          success: code === 0,
          exitCode: code,
          keyword: keyword,
          results: results,
          stdout: stdout,
          stderr: stderr,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        reject({
          success: false,
          error: error.message,
          exitCode: code,
          keyword: keyword,
          stdout: stdout,
          stderr: stderr,
          timestamp: new Date().toISOString()
        });
      }
    });

    // プロセス起動エラー
    scraperProcess.on('error', (error) => {
      console.error(`スクレイピングプロセスの起動エラー: ${error.message}`);
      reject({
        success: false,
        error: error.message,
        keyword: keyword,
        timestamp: new Date().toISOString()
      });
    });

    // タイムアウト設定（デフォルト10分、上書き可能）
    const timeoutMs = typeof options.timeout === 'number' ? options.timeout : (10 * 60 * 1000);
    setTimeout(() => {
      if (!scraperProcess.killed) {
        console.log('スクレイピングプロセスをタイムアウトで終了');
        scraperProcess.kill('SIGTERM');
        reject({
          success: false,
          error: 'タイムアウト',
          keyword: keyword,
          timestamp: new Date().toISOString()
        });
      }
    }, timeoutMs);
  });
}

/**
 * スクレイピング結果を取得
 * @returns {Promise<Array>} 結果データ
 */
export async function getScrapingResults() {
  const dataPath = path.join(SCRAPER_PATH, 'data');
  const files = ['all_profiles.json', 'threads_profiles_new.csv'];
  
  const results = {};
  
  for (const file of files) {
    const filePath = path.join(dataPath, file);
    try {
      const exists = await fs.access(filePath).then(() => true).catch(() => false);
      if (exists) {
        if (file.endsWith('.json')) {
          const content = await fs.readFile(filePath, 'utf-8');
          results[file] = JSON.parse(content);
        } else {
          const content = await fs.readFile(filePath, 'utf-8');
          results[file] = content;
        }
      }
    } catch (error) {
      console.warn(`結果ファイルの読み込みエラー: ${file} - ${error.message}`);
    }
  }
  
  return results;
}

/**
 * スクレイピングジョブの状態を確認
 * @param {string} jobId - ジョブID
 * @returns {Promise<Object>} ジョブ状態
 */
export async function getScrapingJobStatus(jobId) {
  // 実装予定: ジョブ状態の管理
  return {
    jobId: jobId,
    status: 'unknown',
    message: 'ジョブ状態管理は未実装'
  };
}

/**
 * 実行中のスクレイピングジョブを停止
 * @param {string} jobId - ジョブID
 * @returns {Promise<boolean>} 停止成功フラグ
 */
export async function stopScrapingJob(jobId) {
  // 実装予定: ジョブの停止機能
  console.log(`ジョブ停止要求: ${jobId}`);
  return false;
}