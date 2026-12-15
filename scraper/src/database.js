/**
 * データベース連携ヘルパー
 * スクレイピング結果をNeonDBに保存するための機能
 */

import { PrismaClient } from '../../node_modules/@prisma/client/index.js';
import { cleanPostContent } from './post-cleaner.js';

let prisma = null;

/**
 * Prismaクライアントを初期化
 */
function initializePrisma() {
  if (!prisma) {
    prisma = new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL
        }
      }
    });
  }
  return prisma;
}

/**
 * 重複チェック: 同じキーワード・実行タイプ・時間帯での実行を防ぐ
 * @param {string} keyword - 検索キーワード
 * @param {string} executionType - 実行タイプ
 * @param {Date} startTime - 開始時刻
 * @param {number} toleranceMinutes - 許容時間（分）
 * @returns {Promise<boolean>} 重複があるかどうか
 */
export async function checkDuplicateExecution(keyword, executionType, startTime, toleranceMinutes = 5) {
  const client = initializePrisma();
  
  try {
    // 指定時間の前後5分以内に同じキーワード・実行タイプの履歴があるかチェック
    const toleranceMs = toleranceMinutes * 60 * 1000;
    const startRange = new Date(startTime.getTime() - toleranceMs);
    const endRange = new Date(startTime.getTime() + toleranceMs);

    const existingHistory = await client.collectionHistory.findFirst({
      where: {
        keyword: keyword,
        executionType: executionType,
        startTime: {
          gte: startRange,
          lte: endRange
        }
      }
    });

    return existingHistory !== null;
  } catch (error) {
    console.error('重複チェックエラー:', error);
    return false; // エラー時は重複なしとして処理を続行
  }
}

/**
 * 安全な収集履歴作成（重複防止付き）
 * @param {string} keyword - 検索キーワード
 * @param {string} jobId - スクレイピングジョブID
 * @param {number} keywordId - キーワードID（オプション）
 * @param {string} executionType - 実行タイプ
 * @returns {Promise<Object>} 作成結果
 */
export async function createCollectionHistorySafe(keyword, jobId, keywordId = null, executionType = 'manual') {
  const client = initializePrisma();
  
  try {
    const startTime = new Date();

    // 重複チェック
    const isDuplicate = await checkDuplicateExecution(keyword, executionType, startTime);

    if (isDuplicate) {
      console.log(`重複実行を検出: キーワード="${keyword}", 実行タイプ="${executionType}"`);
      return {
        success: false,
        error: 'DUPLICATE_EXECUTION',
        message: '同じキーワードの実行が既に進行中または最近完了しています'
      };
    }

    // 重複がない場合は作成
    const collectionHistory = await client.collectionHistory.create({
      data: {
        keyword,
        jobId,
        keywordId,
        status: 'RUNNING',
        startTime: startTime,
        executionType: executionType,
        priority: 'normal'
      }
    });
    
    console.log(`収集履歴を作成しました: ID=${collectionHistory.id}, キーワード="${keyword}"`);
    return {
      success: true,
      data: collectionHistory
    };
  } catch (error) {
    console.error('収集履歴の作成に失敗しました:', error);
    
    // Prismaのユニーク制約エラーの場合
    if (error && error.code === 'P2002') {
      return {
        success: false,
        error: 'UNIQUE_CONSTRAINT_VIOLATION',
        message: '重複する収集履歴の作成が試行されました'
      };
    }

    return {
      success: false,
      error: 'DATABASE_ERROR',
      message: error.message || String(error)
    };
  }
}

/**
 * 収集履歴を作成（従来版、後方互換性のため残す）
 * @param {string} keyword - 検索キーワード
 * @param {string} jobId - スクレイピングジョブID
 * @param {number} keywordId - キーワードID（オプション）
 * @returns {Promise<Object>} 作成された収集履歴
 */
export async function createCollectionHistory(keyword, jobId, keywordId = null) {
  const client = initializePrisma();
  
  try {
    const collectionHistory = await client.collectionHistory.create({
      data: {
        keyword,
        jobId,
        keywordId,
        status: 'RUNNING',
        startTime: new Date(),
        executionType: 'manual',
        priority: 'normal'
      }
    });
    
    console.log(`収集履歴を作成しました: ID=${collectionHistory.id}, キーワード="${keyword}"`);
    return collectionHistory;
  } catch (error) {
    console.error('収集履歴の作成に失敗しました:', error);
    throw error;
  }
}

/**
 * 収集履歴を更新
 * @param {string} historyId - 収集履歴ID
 * @param {Object} updateData - 更新データ
 * @returns {Promise<Object>} 更新された収集履歴
 */
export async function updateCollectionHistory(historyId, updateData) {
  const client = initializePrisma();
  
  try {
    const updatedHistory = await client.collectionHistory.update({
      where: { id: historyId },
      data: {
        ...updateData,
        updatedAt: new Date()
      }
    });
    
    console.log(`収集履歴を更新しました: ID=${historyId}`);
    return updatedHistory;
  } catch (error) {
    console.error('収集履歴の更新に失敗しました:', error);
    throw error;
  }
}

/**
 * 収集履歴を完了状態に更新
 * @param {string} historyId - 収集履歴ID
 * @param {number} accountsCollected - 収集されたアカウント数
 * @param {number} duration - 実行時間（ミリ秒）
 * @returns {Promise<Object>} 更新された収集履歴
 */
export async function completeCollectionHistory(historyId, accountsCollected, duration) {
  const updateData = {
    status: 'COMPLETED',
    endTime: new Date(),
    duration,
    accountsCollected
  };
  
  return await updateCollectionHistory(historyId, updateData);
}

/**
 * 収集履歴を失敗状態に更新
 * @param {string} historyId - 収集履歴ID
 * @param {string} errorMessage - エラーメッセージ
 * @param {number} accountsCollected - 収集されたアカウント数
 * @param {number} duration - 実行時間（ミリ秒）
 * @returns {Promise<Object>} 更新された収集履歴
 */
export async function failCollectionHistory(historyId, errorMessage, accountsCollected = 0, duration = null) {
  const updateData = {
    status: 'FAILED',
    endTime: new Date(),
    errorMessage,
    accountsCollected
  };
  
  if (duration !== null) {
    updateData.duration = duration;
  }
  
  return await updateCollectionHistory(historyId, updateData);
}

/**
 * ThreadsProfileデータを保存
 * @param {Object} profileData - プロフィールデータ
 * @returns {Promise<Object>} 保存されたプロフィール
 */
export async function saveThreadsProfile(profileData) {
  const client = initializePrisma();
  
  try {
    // 既存のプロフィールをチェック
    const existingProfile = await client.threadsProfile.findUnique({
      where: { username: profileData.username }
    });
    
      if (existingProfile) {
        // 既存のプロフィールを更新
        const updatedProfile = await client.threadsProfile.update({
          where: { username: profileData.username },
          data: {
            url: profileData.url,
            displayName: profileData.displayName || null,
            avatar: profileData.avatar || null,
            bio: profileData.profileText || null,
            followers: BigInt(profileData.followersCount || 0),
            recentPosts: profileData.recentPostsCount || 0,
            avgLikes: profileData.averageLikes || 0,
            engagementRate: profileData.engagementRate || 0,
            hasQuoteTweets: profileData.hasQuotePostInLastWeek || false,
            hasReplies: profileData.hasReplyToReply || false,
            category: profileData.category ?? null,
            tags: Array.isArray(profileData.tags) ? profileData.tags : undefined,
            updatedAt: new Date()
          }
        });
      
      console.log(`プロフィールを更新しました: ${profileData.username}`);
      return updatedProfile;
      } else {
        // 新しいプロフィールを作成
        const newProfile = await client.threadsProfile.create({
          data: {
            username: profileData.username,
            url: profileData.url,
            displayName: profileData.displayName || null,
            avatar: profileData.avatar || null,
            bio: profileData.profileText || null,
            followers: BigInt(profileData.followersCount || 0),
            recentPosts: profileData.recentPostsCount || 0,
            avgLikes: profileData.averageLikes || 0,
            engagementRate: profileData.engagementRate || 0,
            hasQuoteTweets: profileData.hasQuotePostInLastWeek || false,
            hasReplies: profileData.hasReplyToReply || false,
            category: profileData.category ?? null,
            tags: Array.isArray(profileData.tags) ? profileData.tags : []
          }
        });
      
      console.log(`新しいプロフィールを作成しました: ${profileData.username}`);
      return newProfile;
    }
  } catch (error) {
    console.error('プロフィールの保存に失敗しました:', error);
    throw error;
  }
}

/**
 * Keywordを取得（存在しない場合は作成）
 * @param {string} keyword
 * @returns {Promise<Object>} Keywordレコード
 */
export async function getOrCreateKeyword(keyword) {
  const client = initializePrisma();
  try {
    const kw = await client.keyword.upsert({
      where: { keyword },
      update: {},
      create: { keyword }
    });
    return kw;
  } catch (error) {
    console.error('キーワードの作成/取得に失敗しました:', error);
    throw error;
  }
}

/**
 * 投稿データを保存（既存重複はスキップ）
 * @param {string} keyword - 検索キーワード
 * @param {string} author - 投稿者ユーザー名
 * @param {Array<Object>} posts - { url, content, publishedAt, likes, replies, reposts, comments }
 * @returns {Promise<number>} 保存件数
 */
export async function savePostsForProfile(keyword, author, posts) {
  const client = initializePrisma();
  try {
    const kw = await getOrCreateKeyword(keyword);
    const keywordId = kw.id;

    let savedCount = 0;
    for (const p of posts) {
      if (!p || (!p.url && !p.content)) continue;

      // 重複チェック（URL+author で簡易判定）
      const existing = await client.post.findFirst({
        where: {
          url: p.url || '',
          author: author
        }
      });

      if (existing) continue;

      const metadata = {
        likes: typeof p.likes === 'number' ? p.likes : 0,
        replies: typeof p.replies === 'number' ? p.replies : 0,
        reposts: typeof p.reposts === 'number' ? p.reposts : 0,
        comments: typeof p.comments === 'number' ? p.comments : (typeof p.replies === 'number' ? p.replies : 0),
        type: typeof p.kind === 'string' ? p.kind : 'post'
      };

      // 投稿文から本文のみを抽出
      const cleanedContent = cleanPostContent(p.content || '');
      
      await client.post.create({
        data: {
          keywordId,
          url: p.url || `threads://post/${Date.now()}-${Math.random().toString(36).slice(2)}`,
          title: null,
          content: cleanedContent.slice(0, 5000),
          author,
          publishedAt: p.publishedAt ? new Date(p.publishedAt) : new Date(),
          platform: 'threads',
          metadata,
          // トップレベルの数値カラムも保存して検索しやすくする
          likes: metadata.likes,
          replies: metadata.replies,
          reposts: metadata.reposts,
          comments: metadata.comments,
          quotes: metadata.type === 'quote' ? 1 : (typeof p.quotes === 'number' ? p.quotes : 0)
        }
      });
      savedCount++;
    }
    return savedCount;
  } catch (error) {
    console.error('投稿データの保存に失敗しました:', error);
    throw error;
  }
}

/**
 * データベース接続を閉じる
 */
export async function closeDatabaseConnection() {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
    console.log('データベース接続を閉じました');
  }
}

/**
 * 一意のジョブIDを生成
 * @returns {string} ジョブID
 */
export function generateJobId() {
  try {
    const prefix = process.env.JOB_ID_PREFIX;
    // バルク実行時（全有効キーワードを実行）の識別用プレフィックス
    if (prefix === 'bulk_all') {
      return `bulk_all_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
  } catch (_) {
    // 環境変数未設定などは無視して通常IDを返す
  }
  return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
