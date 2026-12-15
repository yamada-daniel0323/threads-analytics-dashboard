import { createPlaywrightRouter, Dataset, log } from 'crawlee';
import { Actor } from 'apify';
import { saveThreadsProfile, savePostsForProfile } from './database.js';
import { classifyAccount } from './classifier/classifier.js';

export const router = createPlaywrightRouter();

router.addDefaultHandler(async ({ request, page, log, crawler }) => {
    log.info(`========================================`);
    log.info(`開始: Threads 投稿検索処理 - ${request.url}`);
    log.info(`========================================`);
    
    // ページの読み込み完了を待機
    log.info(`ページの読み込み完了を待機中...`);
    await page.waitForLoadState('networkidle');
    log.info(`ページの読み込みが完了しました`);
    
    try {
        // 厳格モードはリクエスト単位のuserData、なければグローバルに保存された値を参照
        const strictMode = Boolean(request.userData?.strictMode) || Boolean(await Actor.getValue('STRICT_MODE'));
        // 検索ページの場合（strictModeの時はスキップ）
        if (request.url.includes('/search') && !strictMode) {
            log.info(`検索ページの処理を開始します`);
            
            try {
                // User-Agent を設定してBot判定を回避
                await page.setExtraHTTPHeaders({
                    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
                });
                
                // 検索キーワードを取得
                const keyword = request.userData?.searchKeyword || await Actor.getValue('SEARCH_KEYWORD') || 'スニーカー';
                log.info(`検索キーワード: ${keyword}`);
                
                // URLにクエリが付与されている場合は直接結果ページとして扱う
                if (!request.url.includes('?q=')) {
                    // 検索ボックスを見つけて入力
                    await page.waitForSelector('input[type="text"], input[placeholder*="Search"], input[aria-label*="Search"]', { timeout: 10000 });
                    await page.click('input[type="text"], input[placeholder*="Search"], input[aria-label*="Search"]');
                    await page.keyboard.type(keyword);
                    await page.keyboard.press('Enter');
                } else {
                    log.info('検索クエリ付きURLのため、入力操作をスキップします');
                }
                
                // 検索結果が表示されるまで待機（より長い時間）
                await page.waitForTimeout(8000);
                log.info('検索結果ページを表示中...');
                
                // 投稿要素が描画されるまで待機
                try {
                    await page.waitForSelector('article, div[role="article"], div[data-testid="post"], .x1lliihq, .post', { timeout: 15000 });
                    log.info('投稿要素の描画を確認しました');
                } catch (waitError) {
                    log.warn('投稿要素の待機がタイムアウトしました。別のセレクタで試行します。');
                }
                
                // デバッグ: 現在のURLを確認
                const currentUrl = page.url();
                log.info(`現在のURL: ${currentUrl}`);
                
                // スクリーンショットを撮影して確認（タイムアウト回避のためコメントアウト）
                // await page.screenshot({ path: 'search-results.png' });
                // log.info('スクリーンショットを保存しました: search-results.png');
                
                // デバッグ用: 実際に見つかった要素数を確認
                const posts = await page.$$('article');
                log.info(`article要素: ${posts.length}件`);
                
                const roleArticles = await page.$$('div[role="article"]');
                log.info(`div[role="article"]要素: ${roleArticles.length}件`);
                
                const testidPosts = await page.$$('div[data-testid="post"]');
                log.info(`div[data-testid="post"]要素: ${testidPosts.length}件`);
                
                const xElements = await page.$$('.x1lliihq');
                log.info(`.x1lliihq要素: ${xElements.length}件`);
                
                // 投稿結果を取得（複数のセレクタを試行）
                const postLinks = await page.evaluate(() => {
                    // より幅広いセレクタで投稿リンクを探す
                    const selectors = [
                        'a[href*="/t/"]',
                        'a[href*="/p/"]', 
                        'article a',
                        'div[role="article"] a',
                        'div[data-testid="post"] a',
                        '.x1lliihq a',
                        '.post a',
                        'a[href*="threads.net/t/"]',
                        'a[href*="threads.com/t/"]'
                    ];
                    
                    const allLinks = [];
                    selectors.forEach(selector => {
                        const links = Array.from(document.querySelectorAll(selector));
                        allLinks.push(...links);
                    });
                    
                    // 重複を除去してThreadsの投稿URLのみを抽出
                    const uniqueLinks = [...new Set(allLinks.map(link => link.href))];
                    return uniqueLinks.filter(href => 
                        href.includes('/t/') || 
                        href.includes('/p/') ||
                        href.includes('threads.net') ||
                        href.includes('threads.com')
                    );
                });
                
                log.info(`検索結果: ${postLinks.length}件の投稿が見つかりました`);
                
                // デバッグ用: 見つかったリンクの一部を表示
                if (postLinks.length > 0) {
                    log.info(`最初の3件のリンク: ${postLinks.slice(0, 3).join(', ')}`);
                } else {
                    // リンクが見つからない場合、ページの全体的な構造を確認
                    const pageInfo = await page.evaluate(() => {
                        return {
                            title: document.title,
                            bodyText: (document.body?.textContent || '').substring(0, 200),
                            linkCount: document.querySelectorAll('a').length,
                            divCount: document.querySelectorAll('div').length
                        };
                    });
                    log.info(`ページ情報: タイトル="${pageInfo.title}", リンク数=${pageInfo.linkCount}, div数=${pageInfo.divCount}`);
                    log.info(`ページテキスト抜粋: "${pageInfo.bodyText}..."`);
                }
                
                // 最大10件の投稿をキューに追加
                const maxPosts = Math.min(postLinks.length, 10);
                for (let i = 0; i < maxPosts; i++) {
                    await crawler.addRequests([{
                        url: postLinks[i],
                        userData: {
                            isPostPage: true,
                            searchKeyword: keyword
                        }
                    }]);
                }
                
                log.info(`${maxPosts}件の投稿ページをキューに追加しました`);
            } catch (error) {
                log.error(`検索ページの処理中にエラーが発生しました: ${error.message}`);
            }
        }
        // 投稿ページの場合
        else if (request.url.includes('/t/') || request.url.includes('/p/')) {
            // 投稿ページの処理（strictModeの時は完全スキップ）
            if (strictMode) {
                log.info(`strictModeのため投稿ページ処理をスキップします（キュー追加もなし）`);
                return; // 何も追加しない
            } else {
                log.info(`投稿ページの処理を開始します`);
            
            // 投稿内容を取得
            try {
                log.info(`投稿内容の取得準備中...`);
                await page.waitForTimeout(3000);
                
                // 投稿内容を取得
                const postContent = await page.evaluate(() => {
                    // 投稿テキストを含む要素を探す
                    const postElement = document.querySelector('div[role="article"], article, div[data-testid="post"], div.thread-item');
                    if (!postElement) return '';
                    
                    // 不要な要素を除去するための関数
                    function cleanPostContent(element) {
                        const clone = element.cloneNode(true);
                        
                        // 除去対象の要素を定義
                        const removeSelectors = [
                            // ユーザー名関連
                            'a[href*="/@"]',
                            '[data-testid="username"]',
                            '[data-testid="user-name"]',
                            // アクション要素
                            'button',
                            '[role="button"]',
                            '[data-testid="like"]',
                            '[data-testid="reply"]',
                            '[data-testid="repost"]',
                            '[data-testid="share"]',
                            // 時間表示
                            'time',
                            '[datetime]',
                            // その他のメタデータ
                            '[data-testid="post-stats"]',
                            '[data-testid="engagement"]',
                            '.post-actions',
                            '.post-metadata'
                        ];
                        
                        // 指定されたセレクタの要素を削除
                        removeSelectors.forEach(selector => {
                            const elements = clone.querySelectorAll(selector);
                            elements.forEach(el => el.remove());
                        });
                        
                        let text = clone.textContent || '';
                        
                        // テキストベースでの不要な要素除去
                        // ユーザー名パターン（@で始まる文字列）を除去
                        text = text.replace(/@[a-zA-Z0-9_]+/g, '');
                        
                        // アクション関連のテキストを除去
                        const actionPatterns = [
                            // 最も包括的なパターンを最初に配置
                            // TranslateLike数字Comment数字Repost数字Shareの全パターン
                            /TranslateLike\d+(?:\.\d+)?K?Comment\d+Repost\d+Share/gi,
                            /(?:Translate)?Like\d+(?:\.\d+)?K?Comment\d+(?:Repost\d+)?(?:Share)?/gi,
                            
                            // アクション要素の組み合わせパターン（順序問わず）
                            /(?:Translate|Like\d+(?:\.\d+)?K?|Comment\d+|Repost\d+|Share){2,}/gi,
                            
                            // 個別のアクション要素
                            /Translate/gi,
                            /Like\s*\d*(?:\.\d+)?K?/gi,
                            /Comment\s*\d*/gi,
                            /Repost\s*\d*/gi,
                            /Share\s*/gi,
                            /いいね\s*\d*/gi,
                            /コメント\s*\d*/gi,
                            /リポスト\s*\d*/gi,
                            /シェア\s*/gi,
                            
                            // 数値パターン
                            /\d+\.\d+K/gi, // いいね数など（例：4.6K）
                            /\d+K/gi, // 数字+K（例：11K）
                            
                            // 日付・時間パターン
                            /\d+\/\d+\/\d+/gi, // 日付パターン
                            /\d{1,2}:\d{2}/gi, // 時間パターン
                            
                            // ユーザー名+数字+日付パターン（例：manakakoumuten373703/31/25）
                            /[a-zA-Z0-9_]+\d+\/\d+\/\d+/gi,
                            
                            // 連続する数字のみのパターン（アクション数値）
                            /\b\d{1,4}\b/gi // 1-4桁の数字（いいね数、コメント数など）
                        ];
                        
                        actionPatterns.forEach(pattern => {
                            text = text.replace(pattern, '');
                        });
                        
                        // 文字列の末尾に残る可能性のあるアクション要素を除去
                        // 末尾のアクション要素パターン
                        const endPatterns = [
                            /TranslateLike[\d\.K]+Comment\d+Repost\d+Share\s*$/gi,
                            /Like[\d\.K]+Comment\d+Repost\d+Share\s*$/gi,
                            /(?:Translate|Like|Comment|Repost|Share)[\d\.K]*\s*$/gi
                        ];
                        
                        endPatterns.forEach(pattern => {
                            text = text.replace(pattern, '');
                        });
                        
                        // 連続する空白や改行を整理
                        text = text
                            .replace(/\s+/g, ' ') // 連続する空白を1つに
                            .replace(/\n\s*\n/g, '\n') // 連続する改行を1つに
                            .trim();
                        
                        return text;
                    }
                    
                    return cleanPostContent(postElement);
                });
                
                log.info(`投稿内容: "${(postContent || '').substring(0, 100)}..."`);
                
                // 投稿者のプロフィールURLを取得
                const authorProfileUrl = await page.evaluate(() => {
                    // 投稿者のプロフィールリンクを探す
                    const authorLink = document.querySelector('a[href*="/@"]');
                    return authorLink ? authorLink.href : '';
                });
                
                if (authorProfileUrl) {
                    log.info(`投稿者のプロフィールURL: ${authorProfileUrl}`);
                    
                    // 投稿者のプロフィールページをキューに追加
                    await crawler.addRequests([{
                        url: authorProfileUrl,
                        userData: {
                            isAuthorProfile: true,
                            postContent,
                            postUrl: request.url,
                            searchKeyword: request.userData?.searchKeyword || '',
                            strictMode: false
                        }
                    }]);
                    
                    log.info(`投稿者のプロフィールページをキューに追加しました`);
                }
            } catch (error) {
                log.error(`投稿ページの処理中にエラーが発生しました: ${error.message}`);
            }
            }
        }
        // プロフィールページの場合
        else if (request.url.includes('/@')) {
            try {
                // URLからユーザー名を抽出
                const username = request.url.match(/\/@([^/]+)/)?.[1];
                log.info(`ユーザー名: ${username || '不明'}`);
                
                // 検索キーワードを取得
                const searchKeyword = request.userData?.searchKeyword || await Actor.getValue('SEARCH_KEYWORD') || 'スニーカー';
                
                // 投稿URLからユーザー名を抽出（既存のusername変数を使用）
                log.info(`ユーザー名: ${username}`);
                
                // プロフィールページに移動
                const profileUrl = `https://www.threads.net/@${username}`;
                log.info(`プロフィールページに移動: ${profileUrl}`);
                
                try {
                    await page.goto(profileUrl, { waitUntil: 'networkidle' });
                    await page.waitForTimeout(3000);
                } catch (error) {
                    log.error(`プロフィールページへの移動に失敗: ${error.message}`);
                    return;
                }
                
                // プロフィールテキストを取得（セレクタ強化 + もっと見る対応）
                // 「もっと見る」や"See more"がある場合は展開を試みる
                try {
                    await page.click('button:has-text("もっと見る")');
                    await page.waitForTimeout(300);
                } catch {}
                try {
                    await page.click('button:has-text("See more")');
                    await page.waitForTimeout(300);
                } catch {}

                const profileText = await page.evaluate((uname) => {
                    // 複数の候補セレクタを順に試行
                    const selectors = [
                        'div[data-testid="user-bio"]',
                        'div[data-testid="profile-bio"]',
                        'div.user-bio',
                        'div.profile-bio',
                        'section[role="region"] div[data-testid="profile-bio"]',
                        'div[aria-label*="bio" i]',
                        'div[class*="bio" i]'
                    ];

                    const normalize = (t) => (t || '')
                        .replace(/\u00A0/g, ' ') // NBSPを通常スペースへ
                        .replace(/[\t ]+/g, ' ') // 連続スペースを1つに
                        .replace(/[\r\f]/g, '')
                        .replace(/[\n]{3,}/g, '\n\n')
                        .trim();

                    for (const sel of selectors) {
                        try {
                            const el = document.querySelector(sel);
                            const text = el?.textContent?.trim();
                            if (text && text.length > 0) return normalize(text);
                        } catch {}
                    }

                    // フォールバック: プロフィールヘッダー付近のテキストからbioっぽい文を推測（投稿領域を明確に除外）
                    try {
                        // 投稿のコンテナを定義して除外関数を用意
                        const postContainers = [
                            'div[data-pressable-container="true"]',
                            'article',
                            'div[role="article"]',
                            'div.x1lliihq.x1plvlek.xryxfnj.x1n2onr6.x193iq5w.xeuugli.x1fj9vlw.x13faqbe.x1vvkbs.x1s928wv.xhkezso.x1gmr53x.x1cpjm7i.x1fgarty.x1943h6x.x1i0vuye.xvs91rp.xo1l8bm.x5n08af.x10wh9bi.x1wdrske.x8viiok.x18hxmgj'
                        ];
                        const isInsidePost = (el) => postContainers.some(sel => el.closest(sel));

                        // ユーザー名アンカーの近傍から探索
                        const atName = '@' + (uname || '').trim();
                        let anchorEl = null;
                        const probeEls = Array.from(document.querySelectorAll('a, span, div'));
                        for (const el of probeEls) {
                            const txt = el.textContent || '';
                            if (txt.includes(atName)) { anchorEl = el; break; }
                        }

                        const searchRoots = [];
                        if (anchorEl) {
                            const headerRoot = anchorEl.closest('header');
                            if (headerRoot) searchRoots.push(headerRoot);
                            const divRoot = anchorEl.closest('div');
                            if (divRoot) searchRoots.push(divRoot);
                            if (divRoot?.parentElement) searchRoots.push(divRoot.parentElement);
                        }
                        const profileRoot = document.querySelector('[data-testid="profile"], div[data-testid="profile-header"]');
                        if (profileRoot) searchRoots.push(profileRoot);

                        // 探索ルートがない場合は、画面上部の領域を対象にする
                        if (searchRoots.length === 0) {
                            const topRegion = document.querySelector('header') || document.body;
                            searchRoots.push(topRegion);
                        }

                        const noisyRe = /(?:Like|Comment|Repost|Share|いいね|コメント|リポスト|シェア)/i;
                        const loginWallRe = /(?:Log in|sign up|Instagram|Join the conversation|Continue with Instagram|Log in with username)/i;
                        const candidates = [];

                        for (const root of searchRoots) {
                            const texts = Array.from(root.querySelectorAll('div, span, p'));
                            for (const el of texts) {
                                if (!el) continue;
                                if (isInsidePost(el)) continue; // 投稿領域は除外
                                const t = (el.textContent || '').trim();
                                if (!t) continue;
                                if (t.includes('@')) continue; // ユーザー名行は除外
                                if (/^フォロワー|followers?/i.test(t)) continue; // フォロワー数などは除外
                                if (/^\d+(?:[,.\d]|K|M)?$/.test(t)) continue; // 数字だけの行は除外
                                if (noisyRe.test(t)) continue; // 投稿UIの文言を含む行は除外
                                if (loginWallRe.test(t)) continue; // ログインウォールの文言は除外
                                if (t.length < 6 || t.length > 600) continue; // 極端な長短は除外
                                candidates.push({ text: t, score: Math.min(t.length, 300) });
                            }
                        }

                        // 最もスコアの高いテキストを採用
                        candidates.sort((a, b) => b.score - a.score);
                        const best = candidates[0]?.text || '';
                        return normalize(best);
                    } catch {}

                    return '';
                }, username);
                
                log.info(`プロフィールテキスト: "${(profileText || '').substring(0, 100)}..."`);
                
                // displayName（表示名）を取得
                const displayName = await page.evaluate(() => {
                    // ユーティリティ
                    const handleRe = /^[A-Za-z0-9._]{3,32}$/;
                    const clean = (t) => (t || '').replace(/\s+/g, ' ').trim();

                    // 1) メタタグから優先的に抽出（例: "表示名 (@username)"）
                    try {
                        const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
                        if (ogTitle) {
                            const m = ogTitle.match(/^(.*?)\s*\(@?[A-Za-z0-9._]{3,32}\)/);
                            const dn = clean(m?.[1] || '');
                            if (dn) return dn;
                        }
                        const title = document.title || '';
                        const mt = title.match(/^(.*?)\s*\(@?[A-Za-z0-9._]{3,32}\)/);
                        const dnt = clean(mt?.[1] || '');
                        if (dnt) return dnt;
                    } catch {}

                    // 2) 複数のセレクタでdisplayNameを探す（ハンドルや@含みは除外）
                    const selectors = [
                        'h1[data-testid="profile-name"]',
                        'h1[role="heading"]',
                        'div[data-testid="profile-header"] h1',
                        'header h1',
                        'div[data-testid="profile"] h1',
                        // 文字太字系は誤検出があるため後段で慎重に扱う
                        'div[data-testid="profile"] span[style*="font-weight"]'
                    ];
                    for (const selector of selectors) {
                        try {
                            const element = document.querySelector(selector);
                            const text = clean(element?.textContent || '');
                            if (!text) continue;
                            // @含みは除外、ハンドル風（英数字+._のみ）も除外
                            if (text.includes('@')) continue;
                            if (handleRe.test(text)) continue;
                            console.log(`displayName found with selector: ${selector}`);
                            return text;
                        } catch (e) {
                            console.log(`Error with selector ${selector}:`, e);
                        }
                    }
                    
                    // フォールバック: プロフィール画像の近くにあるテキストを探す
                    const profileImages = document.querySelectorAll('img[alt*="profile"], img[alt*="Profile"], img[src*="profile"]');
                    for (const img of profileImages) {
                        const parent = img.closest('div');
                        if (parent) {
                            const nameElements = parent.querySelectorAll('span, div');
                            for (const nameEl of nameElements) {
                                const t = clean(nameEl.textContent || '');
                                if (t && !t.includes('@') && !handleRe.test(t) && t.length > 1 && t.length < 50) {
                                    console.log(`displayName found near profile image: ${t}`);
                                    return t;
                                }
                            }
                        }
                    }

                    // 追加フォールバック: h1 とハンドル名の同一コンテナを探索
                    // 例: <div class="xcrlgei"><h1>表示名</h1><span>qininu_seseri</span></div>
                    const containers = Array.from(document.querySelectorAll('div'));
                    for (const c of containers) {
                        const h1 = c.querySelector('h1');
                        // ハンドル候補（英数・アンダースコア・ドットの短い文字列）
                        const span = c.querySelector('span');
                        const handleText = span?.textContent?.trim() || '';
                        if (h1 && h1.textContent && handleText && /^[A-Za-z0-9._]{3,32}$/.test(handleText)) {
                            const dn = clean(h1.textContent);
                            if (dn && dn.length > 0 && !handleRe.test(dn) && !dn.includes('@')) {
                                console.log('displayName found with container h1+span heuristic');
                                return dn;
                            }
                        }
                    }
                    
                    return null;
                });
                
                log.info(`表示名: ${displayName || 'N/A'}`);

                // ページ内からハンドル名（username）を抽出（URL補完用）
                const usernameFromPage = await page.evaluate(() => {
                    const clean = (t) => (t || '').trim();
                    // メタタグから優先抽出
                    try {
                        const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
                        const m = ogTitle.match(/\(@?([A-Za-z0-9._]{3,32})\)/);
                        if (m && m[1]) return m[1];
                    } catch {}
                    try {
                        const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
                        const mc = canonical.match(/\/@([A-Za-z0-9._]{3,32})/);
                        if (mc && mc[1]) return mc[1];
                    } catch {}
                    // 明示的な @username の探索
                    const atCandidates = Array.from(document.querySelectorAll('span, a, div'))
                        .map(el => clean(el.textContent || ''))
                        .filter(t => /^@?[A-Za-z0-9._]{3,32}$/.test(t));
                    // 優先的に '@' 付き、次に '@' なしの候補を返す
                    const atFirst = atCandidates.find(t => t.startsWith('@'));
                    if (atFirst) return atFirst.replace(/^@/, '');
                    const plainFirst = atCandidates.find(t => !t.startsWith('@'));
                    if (plainFirst) return plainFirst;

                    // コンテナヒューリスティック: h1 の直下/近傍の短い文字列
                    const containers = Array.from(document.querySelectorAll('div'));
                    for (const c of containers) {
                        const h1 = c.querySelector('h1');
                        const span = c.querySelector('span');
                        const text = clean(span?.textContent || '');
                        if (h1 && text && /^[A-Za-z0-9._]{3,32}$/.test(text)) {
                            return text;
                        }
                    }
                    return null;
                });
                log.info(`ページ抽出ユーザー名: ${usernameFromPage || 'N/A'}`);
                
                // avatar（プロフィール画像URL）を取得
                const avatar = await page.evaluate(() => {
                    // プロフィール画像のセレクタを試行
                    const selectors = [
                        'img[data-testid="profile-avatar"]',
                        'img[alt*="profile"]',
                        'img[alt*="Profile"]',
                        'img[src*="profile"]',
                        'div[data-testid="profile"] img',
                        'header img',
                        'div[data-testid="profile-header"] img'
                    ];
                    
                    for (const selector of selectors) {
                        try {
                            const img = document.querySelector(selector);
                            if (img && img.src && img.src.startsWith('http')) {
                                console.log(`avatar found with selector: ${selector}`);
                                return img.src;
                            }
                        } catch (e) {
                            console.log(`Error with selector ${selector}:`, e);
                        }
                    }
                    
                    // フォールバック: 最初に見つかった画像を使用
                    const allImages = document.querySelectorAll('img');
                    for (const img of allImages) {
                        if (img.src && img.src.startsWith('http') && 
                            (img.alt?.toLowerCase().includes('profile') || 
                             img.src.includes('profile') ||
                             img.width > 40 && img.height > 40)) {
                            console.log(`avatar found as fallback: ${img.src}`);
                            return img.src;
                        }
                    }
                    
                    return null;
                });
                
                log.info(`プロフィール画像: ${avatar || 'N/A'}`);
                
                // フォロワー数を取得
                let followersCount = 0;
                try {
                    // 待機処理の強化
                    await page.waitForLoadState('networkidle');
                    await page.waitForTimeout(3000);
                    
                    // デバッグ情報を取得
                    const debugInfo = await page.evaluate(() => {
                        const allElements = Array.from(document.querySelectorAll('div, span'));
                        const followerTexts = allElements
                            .filter(el => el.textContent && (el.textContent.includes('フォロワー') || el.textContent.includes('follower')))
                            .map(el => ({ text: el.textContent.trim(), tagName: el.tagName, className: el.className }));
                        
                        return {
                            totalElements: allElements.length,
                            followerTexts: followerTexts.slice(0, 10), // 最初の10件
                            url: window.location.href,
                            title: document.title
                        };
                    });
                    
                    log.info('フォロワー数取得デバッグ情報:');
                    log.info(`- URL: ${debugInfo.url}`);
                    log.info(`- タイトル: ${debugInfo.title}`);
                    log.info(`- 総要素数: ${debugInfo.totalElements}`);
                    log.info(`- フォロワー関連テキスト: ${debugInfo.followerTexts.length}件`);
                    debugInfo.followerTexts.forEach((item, index) => {
                        log.info(`  ${index + 1}. "${item.text}" (${item.tagName})`);
                    });
                    
                    // ブラウザコンソールログをNode.jsに転送
                    const consoleMessages = [];
                    page.on('console', msg => {
                        consoleMessages.push(`[Browser] ${msg.text()}`);
                    });
                    
                    // プロフィールエリアに特化したフォロワー数取得
                    followersCount = await page.evaluate(() => {
                        console.log('フォロワー数取得を開始...');
                        
                        // プロフィール情報エリアを特定するための戦略
                        // 1. プロフィール画像の近くにあるテキストを探す
                        // 2. bio（プロフィール説明）の下にあるフォロワー情報を探す
                        // 3. 投稿エリアを除外する
                        
                        // 投稿エリアを特定して除外
                        const postContainers = [
                            'div[data-pressable-container="true"]', // 投稿のクリック可能エリア
                            'article', // 投稿記事
                            'div[role="article"]', // 投稿記事（role属性）
                            'div.x1lliihq.x1plvlek.xryxfnj.x1n2onr6.x193iq5w.xeuugli.x1fj9vlw.x13faqbe.x1vvkbs.x1s928wv.xhkezso.x1gmr53x.x1cpjm7i.x1fgarty.x1943h6x.x1i0vuye.xvs91rp.xo1l8bm.x5n08af.x10wh9bi.x1wdrske.x8viiok.x18hxmgj' // 投稿の具体的なクラス
                        ];
                        
                        let excludeElements = new Set();
                        postContainers.forEach(selector => {
                            try {
                                const elements = document.querySelectorAll(selector);
                                elements.forEach(el => excludeElements.add(el));
                            } catch (e) {
                                console.log(`セレクタエラー: ${selector}`);
                            }
                        });
                        
                        // プロフィールエリアでフォロワー数を探す
                        const profileSelectors = [
                            // プロフィール情報エリアの一般的なセレクタ
                            'header div, header span',
                            'div[data-testid="profile"] div, div[data-testid="profile"] span',
                            'div[role="banner"] div, div[role="banner"] span',
                            // プロフィール画像周辺
                            'img[alt*="profile"] ~ div, img[alt*="Profile"] ~ div',
                            // bio周辺のテキスト
                            'div[dir="auto"]:not([data-pressable-container])',
                            'span[dir="auto"]:not([data-pressable-container])'
                        ];
                        
                        // フォロワー数を示すパターン
                        const followerPatterns = [
                            /(\d{1,3}(?:,\d{3})*)\s*(?:フォロワー|followers?|Followers?)/i,
                            /(?:フォロワー|followers?|Followers?)\s*(\d{1,3}(?:,\d{3})*)/i,
                            /(\d{1,3}(?:,\d{3})*)\s*(?:人がフォロー|following)/i
                        ];
                        
                        // プロフィールエリアでフォロワー数を検索
                        for (const selector of profileSelectors) {
                            try {
                                const elements = document.querySelectorAll(selector);
                                for (const element of elements) {
                                    // 投稿エリアの要素は除外
                                    let isInPostArea = false;
                                    for (const excludeEl of excludeElements) {
                                        if (excludeEl.contains(element)) {
                                            isInPostArea = true;
                                            break;
                                        }
                                    }
                                    if (isInPostArea) continue;
                                    
                                    const text = element.textContent?.trim();
                                    if (!text) continue;
                                    
                                    // フォロワー数パターンをチェック
                                    for (const pattern of followerPatterns) {
                                        const match = text.match(pattern);
                                        if (match) {
                                            const count = parseInt(match[1].replace(/,/g, ''));
                                            if (count > 0 && count <= 10000000) { // 妥当な範囲
                                                console.log(`フォロワー数発見: ${count} (テキスト: "${text}", セレクタ: ${selector})`);
                                                return count;
                                            }
                                        }
                                    }
                                }
                            } catch (e) {
                                console.log(`セレクタエラー: ${selector} - ${e.message}`);
                            }
                        }
                        
                        // フォールバック: プロフィールエリアで数字のみのテキストを探す
                        // ただし、投稿エリアは除外
                        console.log('フォールバック検索を開始...');
                        const allElements = document.querySelectorAll('div, span');
                        const numberCandidates = [];
                        
                        for (const element of allElements) {
                            // 投稿エリアの要素は除外
                            let isInPostArea = false;
                            for (const excludeEl of excludeElements) {
                                if (excludeEl.contains(element)) {
                                    isInPostArea = true;
                                    break;
                                }
                            }
                            if (isInPostArea) continue;
                            
                            const text = element.textContent?.trim();
                            if (!text) continue;
                            
                            // 数字のみのテキストをチェック
                            const numberMatch = text.match(/^(\d{1,3}(?:,\d{3})*)$/);
                            if (numberMatch) {
                                const count = parseInt(numberMatch[1].replace(/,/g, ''));
                                if (count >= 50 && count <= 1000000) { // フォロワー数として妥当な範囲
                                    // 要素の位置を確認（画面上部にあるものを優先）
                                    const rect = element.getBoundingClientRect();
                                    numberCandidates.push({
                                        count: count,
                                        y: rect.top,
                                        element: element,
                                        text: text
                                    });
                                }
                            }
                        }
                        
                        // 画面上部にある数字を優先（プロフィール情報は通常上部にある）
                        if (numberCandidates.length > 0) {
                            numberCandidates.sort((a, b) => a.y - b.y);
                            const candidate = numberCandidates[0];
                            console.log(`フォールバック候補: ${candidate.count} (位置: ${candidate.y}, テキスト: "${candidate.text}")`);
                            return candidate.count;
                        }
                        
                        console.log('フォロワー数が見つかりませんでした');
                        return 0;
                    });
                    
                    // ブラウザコンソールメッセージを出力
                    if (consoleMessages.length > 0) {
                        log.info('ブラウザコンソールメッセージ:');
                        consoleMessages.forEach(msg => log.info(msg));
                    }
                    
                    log.info(`フォロワー数: ${followersCount}`);
                } catch (error) {
                    log.error(`フォロワー数の取得中にエラーが発生しました: ${error.message}`);
                    followersCount = 0;
                    log.warn(`フォロワー数の抽出に失敗: 0として扱います`);
                }
                
                // 投稿を取得
                log.info(`投稿情報の取得準備中...`);
                
                // 投稿要素の待機処理を強化
                try {
                    await page.waitForFunction(() => {
                        return document.querySelectorAll('div[data-pressable-container="true"], div.x1lliihq').length > 0;
                    }, { timeout: 15000 });
                } catch (error) {
                    log.warn(`投稿要素の待機がタイムアウトしました: ${error.message}`);
                }
                
                await page.waitForTimeout(5000);
                
                // 投稿取得のデバッグ情報
                const postDebugInfo = await page.evaluate(() => {
                    const selectors = [
                        'div[data-pressable-container="true"]',
                        'div.x1lliihq',
                        'div[role="button"]',
                        'div[role="article"]',
                        'article',
                        'div[data-testid="post"]',
                        'div.thread-item'
                    ];
                    
                    const results = {};
                    selectors.forEach(selector => {
                        const elements = document.querySelectorAll(selector);
                        results[selector] = {
                            count: elements.length,
                            sampleTexts: Array.from(elements).slice(0, 3).map(el => el.textContent?.substring(0, 100)).filter(Boolean)
                        };
                    });
                    
                    return results;
                });
                log.info('投稿取得デバッグ情報:');
                 Object.entries(postDebugInfo).forEach(([selector, data]) => {
                     log.info(`- ${selector}: ${data.count}件`);
                     if (data.sampleTexts.length > 0) {
                         data.sampleTexts.forEach((text, index) => {
                             const safeText = (text || '').substring(0, 80);
                             log.info(`  ${index + 1}. ${safeText}...`);
                         });
                     }
                 });
                
                // 実際の投稿詳細を取得
                const posts = await page.evaluate(() => {
                    const selectors = [
                        'div[data-pressable-container="true"]',
                        'div[role="article"]',
                        'article',
                        'div[data-testid="post"]',
                        'div.thread-item',
                        'div.x1lliihq'
                    ];

                    function extractCounts(container) {
                        // 1) テキストから推定（多言語対応）
                        const text = container.textContent || '';
                        const likePatterns = [
                            /いいね[!！」]*\s*(\d+)/,
                            /(\d+)\s*いいね[!！」]*/,
                            /likes?\s*(\d+)/i,
                            /(\d+)\s*likes?/i
                        ];
                        const replyPatterns = [
                            /返信\s*(\d+)/,
                            /(\d+)\s*返信/,
                            /repl(?:y|ies)\s*(\d+)/i,
                            /(\d+)\s*repl(?:y|ies)/i,
                            /コメント(?:する)?\s*(\d+)/,
                            /(\d+)\s*コメント(?:する)?/
                        ];
                        const repostPatterns = [
                            /リポスト\s*(\d+)/,
                            /(\d+)\s*リポスト/,
                            /再投稿\s*(\d+)/,
                            /(\d+)\s*再投稿/,
                            /reposts?\s*(\d+)/i,
                            /(\d+)\s*reposts?/i
                        ];
                        const commentPatterns = [
                            /コメント(?:する)?\s*(\d+)/,
                            /(\d+)\s*コメント(?:する)?/,
                            /comments?\s*(\d+)/i,
                            /(\d+)\s*comments?/i
                        ];

                        function findCount(patterns, sourceText) {
                            const t = sourceText || text;
                            for (const p of patterns) {
                                const m = t.match(p);
                                if (m && m[1]) {
                                    const n = parseInt(m[1].replace(/[,\.]/g, ''));
                                    if (!isNaN(n)) return n;
                                }
                            }
                            return 0;
                        }

                        // 2) aria-label やボタンからの数値取得（UI構造に強い）
                        function extractFromLabels() {
                            let l = 0, r = 0, rp = 0, c = 0;
                            const nodes = container.querySelectorAll('[aria-label], button[aria-label], a[aria-label]');
                            nodes.forEach((el) => {
                                const label = el.getAttribute('aria-label') || '';
                                const lower = label.toLowerCase();
                                // 各指標ごとにラベルテキストから個別抽出
                                const likeFromLabel = findCount(likePatterns, label);
                                const replyFromLabel = findCount(replyPatterns, label);
                                const repostFromLabel = findCount(repostPatterns, label);
                                const commentFromLabel = findCount(commentPatterns, label);

                                if (label.includes('いいね') || lower.includes('like')) {
                                    l = Math.max(l, likeFromLabel);
                                }
                                if (label.includes('返信') || label.includes('コメント') || lower.includes('reply') || lower.includes('comment')) {
                                    r = Math.max(r, replyFromLabel);
                                    c = Math.max(c, commentFromLabel || replyFromLabel);
                                }
                                if (label.includes('リポスト') || label.includes('再投稿') || lower.includes('repost')) {
                                    rp = Math.max(rp, repostFromLabel);
                                }
                            });
                            return { likes: l, replies: r, reposts: rp, comments: c };
                        }

                        const textCounts = {
                            likes: findCount(likePatterns),
                            replies: findCount(replyPatterns),
                            reposts: findCount(repostPatterns),
                            comments: findCount(commentPatterns)
                        };
                        const labelCounts = extractFromLabels();

                        // 3) 統合（ラベル優先、欠損はテキストで補完）
                        let likes = Math.max(textCounts.likes, labelCounts.likes);
                        let replies = Math.max(textCounts.replies, labelCounts.replies);
                        let reposts = Math.max(textCounts.reposts, labelCounts.reposts);
                        let comments = Math.max(textCounts.comments, labelCounts.comments, replies);

                        // 値のクレンジング（明らかに不自然な値は0）
                        likes = Number.isFinite(likes) && likes >= 0 && likes < 100000 ? likes : 0;
                        replies = Number.isFinite(replies) && replies >= 0 && replies < 100000 ? replies : 0;
                        reposts = Number.isFinite(reposts) && reposts >= 0 && reposts < 100000 ? reposts : 0;
                        comments = Number.isFinite(comments) && comments >= 0 && comments < 100000 ? comments : 0;

                        return { likes, replies, reposts, comments };
                    }

                    function findPostUrl(container) {
                        const link = container.querySelector('a[href*="/t/"]:not([role="button"])')
                            || container.querySelector('a[href*="threads.net/t/"]')
                            || container.querySelector('a[href*="/p/"]');
                        return link ? link.href : '';
                    }

                    function extractPublishedAt(container) {
                        // 1) time要素やdate属性を優先
                        try {
                            const timeEl = container.querySelector('time');
                            const dt = timeEl?.getAttribute('datetime') || timeEl?.dateTime;
                            if (dt) return new Date(dt).toISOString();
                        } catch {}
                        // 2) aria-labelやtitleに日時が含まれる要素
                        try {
                            const el = container.querySelector('[aria-label], [title]');
                            const label = el?.getAttribute('aria-label') || el?.getAttribute('title') || '';
                            const iso = parseDateLike(label);
                            if (iso) return iso;
                        } catch {}
                        // 3) テキストから相対・絶対日時を推定
                        const txt = container.textContent || '';
                        const iso = parseDateLike(txt);
                        return iso || new Date().toISOString();
                    }

                    function parseDateLike(text) {
                        const t = String(text || '');
                        // YYYY/MM/DD
                        const m1 = t.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/);
                        if (m1) {
                            const y = parseInt(m1[1], 10);
                            const mo = parseInt(m1[2], 10) - 1;
                            const d = parseInt(m1[3], 10);
                            return new Date(y, mo, d).toISOString();
                        }
                        // MM/DD[/YY]
                        const m2 = t.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
                        if (m2) {
                            const now = new Date();
                            const y = m2[3] ? parseInt(m2[3].length === 2 ? '20' + m2[3] : m2[3], 10) : now.getFullYear();
                            const mo = parseInt(m2[1], 10) - 1;
                            const d = parseInt(m2[2], 10);
                            return new Date(y, mo, d).toISOString();
                        }
                        // 相対時間: X日 / X時間 / X分
                        const md = t.match(/(\d+)\s*日/);
                        if (md) {
                            const days = parseInt(md[1], 10);
                            const dt = new Date();
                            dt.setDate(dt.getDate() - days);
                            return dt.toISOString();
                        }
                        const mh = t.match(/(\d+)\s*時間/);
                        if (mh) {
                            const hours = parseInt(mh[1], 10);
                            const dt = new Date();
                            dt.setHours(dt.getHours() - hours);
                            return dt.toISOString();
                        }
                        const mm = t.match(/(\d+)\s*分/);
                        if (mm) {
                            const mins = parseInt(mm[1], 10);
                            const dt = new Date();
                            dt.setMinutes(dt.getMinutes() - mins);
                            return dt.toISOString();
                        }
                        return null;
                    }

                    let all = [];
                    function detectKind(text, counts) {
                        const t = String(text || '').toLowerCase();
                        const isReply = /\b返信\b/.test(t) || /\breply(?:ing)?\b/.test(t) || t.startsWith('@');
                        const isQuote = /\b引用\b/.test(t) || /\bquote\b/.test(t);
                        const isRepost = /\b再投稿\b/.test(t) || /\bリポスト\b/.test(t) || /\brepost\b/.test(t);
                        if (isReply) return 'reply';
                        if (isQuote) return 'quote';
                        if (isRepost) return 'repost';
                        // 返信数が極端に多く、他指標が低い場合は返信扱い
                        if ((counts?.replies || 0) > Math.max(5, (counts?.likes || 0) * 0.5)) return 'reply';
                        return 'post';
                    }
                    for (const selector of selectors) {
                        const nodes = Array.from(document.querySelectorAll(selector));
                        for (const el of nodes) {
                            const text = (el.textContent || '').trim();
                            if (!text || text.length < 10) continue;

                            const counts = extractCounts(el);
                            const url = findPostUrl(el);
                            const kind = detectKind(text, counts);
                            all.push({
                                content: text,
                                url,
                                publishedAt: extractPublishedAt(el),
                                likes: counts.likes,
                                replies: counts.replies,
                                reposts: counts.reposts,
                                comments: counts.comments,
                                kind,
                                selector
                            });
                    }
                }

                    // 重複除去（本文の先頭50文字＋URL）
                    const unique = [];
                    const seen = new Set();
                    for (const p of all) {
                        const key = (p.content || '').slice(0, 50) + '|' + (p.url || '');
                        if (!seen.has(key)) {
                            seen.add(key);
                            unique.push(p);
                        }
                    }
                    return unique;
                });
                
                log.info(`検出された投稿数: ${posts.length}件`);
                if (posts.length > 0) {
                    const exampleText = (posts[0].content || '').substring(0, 100);
                    log.info(`投稿例: ${exampleText}...`);
                    log.info(`使用されたセレクタ: ${posts[0].selector}`);
                }
                
                // 現在の日付から3日前の日付を計算
                const threeDaysAgo = new Date();
                threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
                
                // 1週間前の日付を計算
                const oneWeekAgo = new Date();
                oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
                
                // 投稿データを収集
                const recentPosts = [];
                let totalLikes = 0;
                let hasQuotePostInLastWeek = false;
                let hasReplyToReply = false;
                
                // 投稿内容にキーワードが含まれているかチェック
                let containsKeywords = false;
                
                // 投稿内容に検索キーワードが含まれているかチェック
                for (const post of posts) {
                    const text = post.content || '';
                    if (text.includes(searchKeyword)) {
                        containsKeywords = true;
                        log.info(`投稿内容に検索キーワード「${searchKeyword}」が含まれています`);
                        break;
                    }
                }
                
                // 実データから集計
                for (const p of posts.slice(0, 10)) {
                    const postDate = new Date(p.publishedAt);
                    const likesCount = typeof p.likes === 'number' ? p.likes : 0;
                    const isQuotePost = (p.reposts && p.reposts > 0)
                        || /(引用|リポスト|再投稿)/.test(p.content || '')
                        || (p.content || '').toLowerCase().includes('repost');
                    const isReply = (p.replies && p.replies > 0)
                        || /(返信)/.test(p.content || '')
                        || (p.content || '').toLowerCase().includes('reply');

                    if (isQuotePost && postDate > oneWeekAgo) {
                        hasQuotePostInLastWeek = true;
                        log.info(`1週間以内の引用投稿を検出しました`);
                    }

                    if (isReply && postDate > threeDaysAgo) {
                        hasReplyToReply = true;
                        log.info(`3日以内のリプライへの返信を検出しました`);
                    }

                    if (postDate > threeDaysAgo) {
                        recentPosts.push({
                            date: postDate,
                            likes: likesCount
                        });
                        totalLikes += likesCount;
                    }
                }
                
                // 言語フィルタによる日本語コンテンツ必須条件は削除

                // 3日以内の投稿の平均いいね数を計算
                const averageLikes = recentPosts.length > 0 ? Math.floor(totalLikes / recentPosts.length) : 0;
                log.info(`3日以内の投稿数: ${recentPosts.length}件`);
                log.info(`平均いいね数: ${averageLikes}`);

                // --- 新しいThreads向けER率ロジック（重み付き） ---
                // 最新30投稿のみを対象とする（期間制限ではなく投稿数制限）
                const weights = { likes: 1.0, replies: 1.5, reposts: 2.0 };
                const validPosts = posts.slice(0, 30); // 最新30投稿
                
                let engagementRate = 0;
                
                if (validPosts.length > 0 && followersCount > 0) {
                    const weightedSum = validPosts.reduce((sum, p) => {
                        const weighted = 
                            (p.likes || 0) * weights.likes + 
                            (p.replies || 0) * weights.replies + 
                            (p.reposts || 0) * weights.reposts;
                        return sum + weighted;
                    }, 0);
                    
                    const avgEngagement = weightedSum / validPosts.length;
                    engagementRate = (avgEngagement / followersCount) * 100;
                }
                
                // ER率を小数点2桁で格納
                engagementRate = parseFloat(engagementRate.toFixed(2));
                log.info(`ER率(最新30投稿・重み付き): ${engagementRate}%`);
                
                // 閾値（環境変数で上書き可能）
                const minFollowers = Number.parseInt(process.env.MIN_FOLLOWERS ?? '500', 10);
                const minRecentPosts = Number.parseInt(process.env.MIN_RECENT_POSTS ?? '1', 10);
                const minAvgLikes = Number.parseInt(process.env.MIN_AVG_LIKES ?? '10', 10);

                // フォロワー数の条件
                const meetsFollowersCriteria = followersCount >= minFollowers;
                
                // 直近投稿数の条件
                const meetsRecentPostsCriteria = recentPosts.length >= minRecentPosts;
                
                // 平均いいね数の条件
                const meetsLikesCriteria = averageLikes >= minAvgLikes;

                // 引用投稿の条件（直近1週間以内に引用投稿をした）
                const meetsQuoteCriteria = Boolean(hasQuotePostInLastWeek);

                // リプライ返信の条件（直近3日以内でリプに対して返信をしている）
                const meetsReplyCriteria = Boolean(hasReplyToReply);

                // 言語の条件は適用しない（日本語コンテンツ判定を撤廃）
                
                log.info(`条件チェック:`);
                log.info(`- フォロワー数 ${minFollowers}人以上: ${meetsFollowersCriteria ? '✅' : '❌'} (${followersCount})`);
                log.info(`- 直近投稿数 ${minRecentPosts}件以上(3日以内): ${meetsRecentPostsCriteria ? '✅' : '❌'} (${recentPosts.length}件)`);
                log.info(`- 平均いいね数 ${minAvgLikes}以上(3日以内): ${meetsLikesCriteria ? '✅' : '❌'} (${averageLikes})`);
                log.info(`- 直近1週間以内に引用投稿あり: ${meetsQuoteCriteria ? '✅' : '❌'}`);
                log.info(`- 直近3日以内にリプに返信あり: ${meetsReplyCriteria ? '✅' : '❌'}`);
                // 日本語コンテンツ必須のログは出力しない
                
                // 必要な条件を満たす（ビジネスアカウント判定を削除）
                log.info(`🔍 条件判定を開始します: ${username}`);
                log.info(`🔍 各条件の状態: フォロワー=${meetsFollowersCriteria}, 投稿=${meetsRecentPostsCriteria}, いいね=${meetsLikesCriteria}, 引用=${hasQuotePostInLastWeek}`);
                
                const meetsAllCriteria = meetsFollowersCriteria && 
                                        meetsRecentPostsCriteria && 
                                        meetsLikesCriteria &&
                                        meetsQuoteCriteria &&
                                        meetsReplyCriteria;
                log.info(`引用投稿とリプライ返信も必須条件です`);
                // 日本語フィルタ有効の説明は削除
                
                log.info(`全条件を満たす: ${meetsAllCriteria ? '✅' : '❌'}`);
                
                if (meetsAllCriteria) {
                    log.info(`🎯 全条件を満たしました！データ保存処理に進みます: ${username}`);
                } else {
                    log.info(`ℹ️ 条件未満ですがプロフィール情報を保存します: ${username}`);
                }

                // 条件に関係なくプロフィールと投稿を保存
                log.info(`🔄 データ保存処理を開始します: ${username}`);

                const finalUsername = usernameFromPage || username;
                // 分類（保存前にカテゴリー/タグ付与）
                let classification = null;
                try {
                    classification = await classifyAccount({
                        profile: { displayName, bio: profileText },
                        posts,
                        meta: { searchKeyword }
                    });
                } catch (e) {
                    log.warn(`分類処理に失敗しました: ${e?.message || e}`);
                }

                const dataToSave = {
                    url: request.url,
                    username: finalUsername,
                    displayName,
                    avatar,
                    followersCount,
                    recentPostsCount: recentPosts.length,
                    averageLikes,
                    engagementRate,
                    hasQuotePostInLastWeek,
                    hasReplyToReply,
                    profileText,
                    searchKeyword,
                    // 付与した分類結果（DB保存側で使用）
                    category: classification?.primaryCategory?.name || null,
                    tags: (classification?.tags || []).map((t) => t.name),
                    scrapedAt: new Date().toISOString()
                };

                log.info(`📊 保存するデータ:`, JSON.stringify(dataToSave, null, 2));

                try {
                    // Apify Datasetに保存
                    await Dataset.pushData({ ...dataToSave, posts });
                    log.info(`✅ Apify Datasetへの保存が完了しました: ${username}`);

                    // NeonDBのThreadsProfileテーブルに保存
                    try {
                        let profileSaved = false;
                        await saveThreadsProfile(dataToSave);
                        profileSaved = true;
                        log.info(`✅ NeonDBへのプロフィール保存が完了しました: ${username}`);

                        // 投稿も保存
                        try {
                            const saved = await savePostsForProfile(searchKeyword, username, posts);
                            log.info(`✅ 投稿を${saved}件保存しました: ${username}`);
                        } catch (postErr) {
                            log.error(`❌ 投稿保存中にエラー: ${postErr.message}`);
                        }

                        // 保存に成功したプロフィールを一意にカウント（履歴のaccountsCollected用）
                        if (profileSaved) {
                            const processed = (await Actor.getValue('PROCESSED_USERNAMES')) || [];
                            const nameToCount = finalUsername || username;
                            const alreadyCounted = processed.includes(nameToCount);
                            if (!alreadyCounted) {
                                processed.push(nameToCount);
                                await Actor.setValue('PROCESSED_USERNAMES', processed);

                                const state = await Actor.getValue('STATE') || { matchedProfiles: 0, maxProfiles: 20 };
                                state.matchedProfiles++;
                                await Actor.setValue('STATE', state);
                                log.info(`✅ プロフィールを収集数に追加: ${nameToCount}`);
                                log.info(`現在の進捗: ${state.matchedProfiles}/${state.maxProfiles} プロフィール`);
                            } else {
                                log.info(`⚠️ 重複プロフィール処理を検出: ${nameToCount} は既にカウント済み`);
                            }
                        }
                    } catch (dbError) {
                        log.error(`❌ NeonDBへの保存中にエラーが発生しました: ${dbError.message}`);
                        log.error(`データベースエラー詳細:`, dbError);
                        // データベースエラーでも処理は続行
                    }

                } catch (saveError) {
                    log.error(`❌ データ保存中にエラーが発生しました: ${saveError.message}`);
                    log.error(`エラー詳細:`, saveError);
                }

                // 収集数のカウントは保存成功時に上で実施済み（条件依存のカウントを廃止）
            } catch (error) {
                log.error(`プロフィール処理中にエラーが発生しました: ${error.message}`);
            }
        }
    } catch (error) {
        log.error(`ページ処理中にエラーが発生しました: ${error.message}`);
    }
});

export default router;
