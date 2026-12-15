import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface JobHistoryItem {
  jobId: string;
  type: string; // キーワード / CSV / スケジュール
  trigger: string; // トリガー内容
  foundCount: number;      // 検索で発見した総件数
  passedCount: number;     // 基準を通過した件数（実際に収集された件数）
  passRate: number;
  executedAt: string; // 実行日時
  duration: number; // 実行時間（秒）
  detailsCount: number; // 詳細件数
}

interface JobHistoryResponse {
  success: boolean;
  data?: JobHistoryItem[];
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<JobHistoryResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Only GET method is allowed'
    });
  }

  try {
    // CollectionHistoryテーブルからデータを取得
    const collectionHistory = await prisma.collectionHistory.findMany({
      orderBy: { startTime: 'desc' },
      take: 50, // 最新50件を取得
      include: {
        keywordRef: true // キーワード情報も含める
      }
    });

    // データを要件に合わせて変換
    const jobHistoryItems: JobHistoryItem[] = await Promise.all(collectionHistory.map(async (item) => {
      // 実行時間を計算（ミリ秒から秒に変換）
      const duration = item.duration ? Math.floor(item.duration / 1000) : 0;
      
      // トリガー内容を決定（キーワードが無い場合はリレーションから取得）
      const keywordText = (item as any).keyword || item.keywordRef?.keyword || '';
      const isCSVKeyword = (keywordText || '').toLowerCase().endsWith('.csv');

      // 種別を決定（履歴の実行タイプのみで判定）
      const isScheduled = item.executionType === 'scheduled';

      let type = 'キーワード';
      if (isScheduled) {
        type = 'スケジュール';
      } else if (isCSVKeyword || item.jobId?.includes('csv') || item.jobId?.includes('batch')) {
        type = 'CSV';
      }

      // トリガー内容を決定
      let trigger = keywordText;
      if (isScheduled) {
        trigger = `スケジュール実行 + ${keywordText}`;
      } else if (item.jobId?.startsWith('bulk_all_')) {
        // 全有効キーワード一括実行の明示表示
        trigger = `全有効キーワードを実行 + ${keywordText}`;
      } else if (isCSVKeyword) {
        // CSVアップロード時は実ファイル名をそのまま表示
        trigger = keywordText;
      } else if (type === 'CSV') {
        // 旧ロジックのフォールバック（キーワードがCSV名でない場合）
        trigger = `batch_upload_${item.jobId?.slice(-6) || '001'}.csv`;
      }

      // 発見件数（検索母数）/ 詳細件数の計算
      // 詳細画面のロジックと一致させる：
      // 1) 該当キーワードの投稿（時間帯内）から著者ユーザー名を抽出
      // 2) 著者に紐づくプロフィール件数を詳細件数とする
      // 3) 著者が取れない場合は時間帯のみのプロフィール件数をフォールバック
      const startTime = item.startTime;
      const endTime = item.endTime ? item.endTime : new Date(item.startTime.getTime() + 60 * 60 * 1000);

      let detailsCount = 0;
      if (item.keywordId) {
        const posts = await prisma.post.findMany({
          where: {
            keywordId: item.keywordId,
            createdAt: {
              gte: startTime,
              lte: endTime
            }
          },
          select: { author: true }
        });
        const authorUsernames = Array.from(new Set(posts.map(p => p.author).filter(Boolean)));
        if (authorUsernames.length > 0) {
          detailsCount = await prisma.threadsProfile.count({
            where: { username: { in: authorUsernames } }
          });
        } else {
          // フォールバック：時間帯のみで新規作成プロフィールをカウント（カテゴリ条件は適用しない）
          detailsCount = await prisma.threadsProfile.count({
            where: {
              createdAt: {
                gte: startTime,
                lte: endTime
              }
            }
          });
        }
      } else {
        // キーワードIDが無い場合は時間帯のみで集計
        detailsCount = await prisma.threadsProfile.count({
          where: {
            createdAt: {
              gte: startTime,
              lte: endTime
            }
          }
        });
      }

      // 発見件数は詳細件数と一致させる（一覧ボタンの表示と整合）
      const foundCount = detailsCount;

      // 基準通過件数は実際に収集された件数
      const passedCount = item.accountsCollected;

      // 通過率を計算
      const passRate = foundCount > 0 ?
        Math.round((passedCount / foundCount) * 100 * 100) / 100 : 0;

      return {
        jobId: item.jobId || `job_${item.id.slice(-8)}`,
        type,
        trigger,
        foundCount,        // 検索で発見した総件数
        passedCount,       // 基準を通過した件数（実際に収集された件数）
        passRate,
        executedAt: item.startTime.toISOString(),
        duration: duration,
        // 詳細件数は詳細画面に表示されるプロフィール件数と一致
        detailsCount: detailsCount
      };
    }));

    res.status(200).json({
      success: true,
      data: jobHistoryItems
    });

  } catch (error) {
    console.error('Error fetching job history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch job history'
    });
  } finally {
    await prisma.$disconnect();
  }
}