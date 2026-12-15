/**
 * Apify Scheduled Scraper Task
 * 
 * このタスクは毎日決まった時間（例：13:00）にApify Schedulerによって実行され、
 * アクティブなdailyキーワードを処理してNext.jsアプリにWebhookで結果を通知します。
 * 
 * 実行フロー:
 * 1. Next.jsアプリのAPIからアクティブなdailyキーワードを取得
 * 2. 各キーワードでスクレイピングを実行
 * 3. 結果をNext.jsのWebhook APIに送信
 */

import { Actor } from 'apify';
import { PuppeteerCrawler } from 'crawlee';

// Next.jsアプリのベースURL（環境変数から取得）
const NEXTJS_BASE_URL = process.env.NEXTJS_BASE_URL || 'https://your-app.vercel.app';
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'your-webhook-secret';

/**
 * Next.jsアプリからアクティブなdailyキーワードを取得
 */
async function fetchActiveKeywords() {
    try {
        const response = await fetch(`${NEXTJS_BASE_URL}/api/keywords/active-daily`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${WEBHOOK_SECRET}`
            }
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch keywords: ${response.statusText}`);
        }

        const data = await response.json();
        return data.keywords || [];
    } catch (error) {
        console.error('Error fetching active keywords:', error);
        return [];
    }
}

/**
 * Webhook経由でNext.jsアプリに結果を送信
 */
async function sendWebhookResult(keywordId, keyword, status, profileCount = 0, errorMessage = null) {
    try {
        const payload = {
            keywordId,
            keyword,
            status, // 'COMPLETED' | 'FAILED'
            profileCount,
            errorMessage,
            executionType: 'scheduled',
            timestamp: new Date().toISOString()
        };

        const response = await fetch(`${NEXTJS_BASE_URL}/api/run-webhook`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${WEBHOOK_SECRET}`
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            console.error(`Webhook failed for keyword ${keywordId}:`, response.statusText);
        } else {
            console.log(`Webhook sent successfully for keyword ${keywordId}`);
        }
    } catch (error) {
        console.error(`Error sending webhook for keyword ${keywordId}:`, error);
    }
}

/**
 * 単一キーワードのスクレイピングを実行
 */
async function scrapeKeyword(keyword, keywordId) {
    console.log(`Starting scraping for keyword: "${keyword}" (ID: ${keywordId})`);
    
    const profiles = [];
    let errorMessage = null;

    try {
        const crawler = new PuppeteerCrawler({
            requestHandler: async ({ page, request }) => {
                console.log(`Processing: ${request.url}`);
                
                // Threadsの検索ページに移動
                await page.goto(`https://www.threads.net/search?q=${encodeURIComponent(keyword)}`, {
                    waitUntil: 'networkidle2',
                    timeout: 30000
                });

                // プロファイル情報を抽出
                const extractedProfiles = await page.evaluate((searchKeyword) => {
                    const profileElements = document.querySelectorAll('[data-testid="UserCell"]');
                    const results = [];

                    profileElements.forEach(element => {
                        try {
                            const usernameElement = element.querySelector('a[href*="/@"]');
                            const username = usernameElement ? usernameElement.href.split('/@')[1] : null;
                            
                            const displayNameElement = element.querySelector('[dir="auto"]');
                            const displayName = displayNameElement ? displayNameElement.textContent.trim() : null;
                            
                            const bioElement = element.querySelector('[data-testid="UserCellBio"]');
                            const bio = bioElement ? bioElement.textContent.trim() : null;
                            
                            const followersElement = element.querySelector('[data-testid="FollowersCount"]');
                            const followersText = followersElement ? followersElement.textContent : '0';
                            const followers = parseInt(followersText.replace(/[^\d]/g, '')) || 0;

                            if (username) {
                                results.push({
                                    username,
                                    displayName,
                                    bio,
                                    followers,
                                    url: `https://www.threads.net/@${username}`,
                                    searchKeyword,
                                    scrapedAt: new Date().toISOString()
                                });
                            }
                        } catch (err) {
                            console.warn('Error extracting profile:', err);
                        }
                    });

                    return results;
                }, keyword);

                profiles.push(...extractedProfiles);
                console.log(`Extracted ${extractedProfiles.length} profiles for keyword: ${keyword}`);
            },
            
            failedRequestHandler: async ({ request, error }) => {
                console.error(`Request failed: ${request.url}`, error);
                errorMessage = error.message;
            },
            
            maxRequestsPerCrawl: 5, // 制限を設けて安定性を確保
            requestHandlerTimeoutSecs: 60,
        });

        // 検索リクエストを追加
        await crawler.addRequests([{
            url: `https://www.threads.net/search?q=${encodeURIComponent(keyword)}`,
            userData: { keyword, keywordId }
        }]);

        // クローリング実行
        await crawler.run();

        // 結果をデータセットに保存
        await Actor.pushData({
            keyword,
            keywordId,
            profileCount: profiles.length,
            profiles,
            status: 'COMPLETED',
            timestamp: new Date().toISOString()
        });

        console.log(`Completed scraping for keyword: "${keyword}" - Found ${profiles.length} profiles`);
        return { success: true, profileCount: profiles.length };

    } catch (error) {
        console.error(`Error scraping keyword "${keyword}":`, error);
        errorMessage = error.message;
        
        await Actor.pushData({
            keyword,
            keywordId,
            profileCount: 0,
            profiles: [],
            status: 'FAILED',
            error: errorMessage,
            timestamp: new Date().toISOString()
        });

        return { success: false, error: errorMessage };
    }
}

/**
 * メイン実行関数
 */
async function main() {
    console.log('Starting Apify Scheduled Scraper Task');
    
    await Actor.init();

    try {
        // アクティブなdailyキーワードを取得
        const keywords = await fetchActiveKeywords();
        console.log(`Found ${keywords.length} active daily keywords`);

        if (keywords.length === 0) {
            console.log('No active daily keywords found. Exiting.');
            await Actor.exit();
            return;
        }

        // 各キーワードを順次処理
        for (const keywordData of keywords) {
            const { id: keywordId, keyword } = keywordData;
            
            try {
                console.log(`Processing keyword: "${keyword}" (ID: ${keywordId})`);
                
                const result = await scrapeKeyword(keyword, keywordId);
                
                if (result.success) {
                    // 成功時のWebhook送信
                    await sendWebhookResult(keywordId, keyword, 'COMPLETED', result.profileCount);
                } else {
                    // 失敗時のWebhook送信
                    await sendWebhookResult(keywordId, keyword, 'FAILED', 0, result.error);
                }
                
                // 次のキーワード処理前に少し待機（レート制限対策）
                await new Promise(resolve => setTimeout(resolve, 2000));
                
            } catch (error) {
                console.error(`Error processing keyword ${keywordId}:`, error);
                await sendWebhookResult(keywordId, keyword, 'FAILED', 0, error.message);
            }
        }

        console.log('All keywords processed successfully');

    } catch (error) {
        console.error('Fatal error in main execution:', error);
        throw error;
    }

    await Actor.exit();
}

// エラーハンドリング
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    process.exit(1);
});

// メイン実行
main().catch(error => {
    console.error('Main execution failed:', error);
    process.exit(1);
});