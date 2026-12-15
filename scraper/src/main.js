/**
 * Threads 投稿検索クローラー
 * Threadsの投稿内容からキーワードを検索して、条件に合うアカウントをデータセットに保存します。
 */

import { Actor } from 'apify';
import { PlaywrightCrawler, log, Dataset } from 'crawlee';
import fs from 'fs/promises';
import path from 'path';

// ログレベルをDEBUGに設定して詳細なログを出力
log.setLevel(log.LEVELS.DEBUG);
import { router } from './routes.js';
import { createCollectionHistory, createCollectionHistorySafe, generateJobId, closeDatabaseConnection } from './database.js';

// Initialize the Apify SDK
await Actor.init();

// 検索キーワードを準備（入力から取得、環境変数、デフォルトの順）
const input = await Actor.getInput() ?? {};
log.info(`取得した入力データ:`, JSON.stringify(input, null, 2));

// 環境変数もチェック
const envKeyword = process.env.SEARCH_KEYWORD;
log.info(`環境変数SEARCH_KEYWORD: ${envKeyword}`);

const searchKeyword = input.searchKeyword || envKeyword || 'AI';

// 検索キーワードをログに出力
log.info(`検索キーワード: ${searchKeyword}`);

// 言語フィルタの設定（入力 > 環境変数 > なし）
const preferredLanguageRaw = typeof input.preferredLanguage === 'string' ? input.preferredLanguage : (process.env.LANG_FILTER || null);
const preferredLanguage = ['ja', 'en', 'zh'].includes(String(preferredLanguageRaw).toLowerCase())
  ? String(preferredLanguageRaw).toLowerCase()
  : null;

// 入力にstartUrlsがあればそれを使用、なければ検索ページを既定にする
const inputStartUrls = Array.isArray(input.startUrls) ? input.startUrls : [];
// 入力URLが検索ページのみの場合はstrictModeを無効化して検索処理を通す
const normalizedInputUrls = inputStartUrls.map((u) => (typeof u === 'string' ? u : u.url));
const hasOnlySearchUrls = normalizedInputUrls.length > 0 && normalizedInputUrls.every((u) => typeof u === 'string' && u.includes('/search'));
const isStrictMode = inputStartUrls.length > 0 && !hasOnlySearchUrls;
const startUrls = isStrictMode
    ? inputStartUrls.map((u) => {
        const url = typeof u === 'string' ? u : u.url;
        const isSearch = url.includes('/search');
        return {
          url,
          userData: { searchKeyword, strictMode: !isSearch }
        };
      })
    : (() => {
        const base = `https://www.threads.net/search?q=${encodeURIComponent(searchKeyword)}`;
        const langBiasQueries = preferredLanguage === 'ja'
          ? [
              base,
              `https://www.threads.net/search?q=${encodeURIComponent(searchKeyword + ' 日本語')}`,
              `https://www.threads.net/search?q=${encodeURIComponent(searchKeyword + ' JA')}`
            ]
          : [base];
        return langBiasQueries.map((url) => ({
          url,
          userData: { searchKeyword, strictMode: false }
        }));
      })();

if (startUrls.length === 1) {
  log.info(`開始URL: ${startUrls[0].url}`);
} else {
  log.info(`開始URL数: ${startUrls.length}件`);
}

// グローバル状態にキーワードを保存
await Actor.setValue('SEARCH_KEYWORD', searchKeyword);
// 厳格モードをグローバルに保存（ルーター側でフォールバックとして参照）
await Actor.setValue('STRICT_MODE', isStrictMode);

// ジョブIDを生成
const jobId = generateJobId();
log.info(`スクレイピングジョブID: ${jobId}`);

// データベースに収集履歴を作成
let collectionHistoryId = null;
try {
    // 収集履歴を作成（重複防止機能付き）
    const historyResult = await createCollectionHistorySafe(
      searchKeyword,
      jobId,
      undefined,
      'manual'
    );

    if (!historyResult.success) {
      log.warn(`重複のため履歴作成をスキップ: ${searchKeyword} (${historyResult.error})`);
      // 重複の場合は処理を終了
      if (historyResult.error === 'DUPLICATE_EXECUTION') {
        log.info('重複実行のため処理を終了します');
        await closeDatabaseConnection();
        await Actor.exit();
        process.exit(0);
      }
      // その他のエラーの場合は従来の方法で作成を試行
      log.info('従来の方法で履歴作成を試行します');
      const collectionHistory = await createCollectionHistory(searchKeyword, jobId);
      collectionHistoryId = collectionHistory.id;
    } else {
      const collectionHistory = historyResult.data;
      collectionHistoryId = collectionHistory.id;
    }
    log.info(`収集履歴を作成しました: ${collectionHistoryId}`);
} catch (error) {
    log.error('収集履歴の作成に失敗しました:', error);
    // データベースエラーでもスクレイピングは続行
}

// 最大100件のアカウントを処理するための状態管理
const configuredMaxProfiles = typeof input.maxProfiles === 'number' && input.maxProfiles > 0
  ? input.maxProfiles
  : (process.env.MAX_PROFILES ? parseInt(process.env.MAX_PROFILES, 10) || 100 : 100);

// （上部でpreferredLanguageを定義済み）

const state = {
    matchedProfiles: 0,
    maxProfiles: configuredMaxProfiles,
    jobId: jobId,
    collectionHistoryId: collectionHistoryId,
    startTime: Date.now(),
    preferredLanguage,
};

// グローバル状態をActorに保存
await Actor.setValue('STATE', state);
// ルーター側でも参照できるように別キーでも保存
await Actor.setValue('LANG_FILTER', preferredLanguage);

const proxyConfiguration = await Actor.createProxyConfiguration();

// 厳格モードの場合、Crawleeの永続キューをクリーンアップして過去の検索/投稿リクエストを排除
try {
    const strictFlag = Boolean(await Actor.getValue('STRICT_MODE'));
    if (strictFlag) {
        const storageDir = path.join(process.cwd(), 'storage');
        const queueDir = path.join(storageDir, 'request_queues');
        await fs.rm(queueDir, { recursive: true, force: true });
        log.info(`strictMode: 既存のリクエストキューをクリアしました (${queueDir})`);
    }
} catch (cleanupErr) {
    log.warning(`リクエストキューのクリーンアップに失敗: ${cleanupErr.message}`);
}

// HEADLESS 環境変数でブラウザ起動モードを制御（デフォルト: true）
const headlessEnv = typeof process.env.HEADLESS === 'string'
  ? process.env.HEADLESS.toLowerCase() === 'true'
  : true;

const crawler = new PlaywrightCrawler({
    proxyConfiguration,
    requestHandler: router,
    maxRequestsPerCrawl: 100, // 安全のため最大リクエスト数を制限
    requestHandlerTimeoutSecs: 120, // 処理タイムアウトを延長
    launchContext: {
        launchOptions: {
            headless: headlessEnv, // 環境に応じてヘッドレス/ヘッドフルを切り替え
            args: [
                '--disable-gpu', // Mitigates the "crashing GPU process" issue in Docker containers
            ],
        },
    },
    // 各リクエスト前に状態をチェック
    preNavigationHooks: [
        async ({ crawler, page }) => {
            const state = await Actor.getValue('STATE') || { matchedProfiles: 0, maxProfiles: 20 };
            if (state.matchedProfiles >= state.maxProfiles) {
                log.info(`Reached the maximum number of matched profiles (${state.maxProfiles}). Stopping the crawler.`);
                await crawler.stop();
            }
            try {
                const lang = (state && state.preferredLanguage) || (await Actor.getValue('LANG_FILTER')) || null;
                if (lang === 'ja' && page) {
                    await page.setExtraHTTPHeaders({ 'Accept-Language': 'ja-JP,ja;q=0.9,en;q=0.8' });
                    await page.addInitScript(() => {
                        try {
                            Object.defineProperty(navigator, 'language', { get: () => 'ja-JP' });
                            Object.defineProperty(navigator, 'languages', { get: () => ['ja', 'ja-JP', 'en'] });
                        } catch {}
                    });
                }
            } catch (e) {
                log.debug(`言語設定の初期化に失敗: ${e?.message || e}`);
            }
        },
    ],
});

log.info('Starting the crawl...', { startUrls });
await crawler.run(startUrls);

log.info('Crawl finished.');

// 収集結果をJSONにエクスポート（UIの参照用）
try {
    const dataset = await Dataset.open();
    const { items } = await dataset.getData();
    const exportDir = path.join(process.cwd(), 'data');
    const exportPath = path.join(exportDir, 'all_profiles.json');
    await fs.mkdir(exportDir, { recursive: true });
    await fs.writeFile(exportPath, JSON.stringify(items || [], null, 2), 'utf-8');
    log.info(`結果をエクスポートしました: ${exportPath} (${(items || []).length}件)`);
} catch (exportErr) {
    log.error(`結果エクスポート中にエラー: ${exportErr.message}`);
}

// スクレイピング終了時に収集履歴を更新
try {
    const finalState = await Actor.getValue('STATE') || state;
    if (finalState.collectionHistoryId) {
        const { completeCollectionHistory, failCollectionHistory } = await import('./database.js');
        const duration = Date.now() - finalState.startTime;
        
        if (finalState.matchedProfiles > 0) {
            await completeCollectionHistory(
                finalState.collectionHistoryId,
                finalState.matchedProfiles,
                duration
            );
            log.info(`収集履歴を完了状態に更新しました: ${finalState.matchedProfiles}件のアカウントを収集`);
        } else {
            await failCollectionHistory(
                finalState.collectionHistoryId,
                '条件に合致するアカウントが見つかりませんでした',
                0,
                duration
            );
            log.info('収集履歴を失敗状態に更新しました: 条件に合致するアカウントなし');
        }
    }
} catch (error) {
    log.error('収集履歴の更新に失敗しました:', error);
}

// データベース接続を閉じる
try {
    await closeDatabaseConnection();
} catch (error) {
    log.error('データベース接続の終了に失敗しました:', error);
}

// Exit successfully
await Actor.exit();
