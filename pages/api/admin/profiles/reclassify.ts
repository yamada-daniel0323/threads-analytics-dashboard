import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

// 動的インポートでスクレイパーの分類器を利用（ESM対応）
async function getClassifier() {
  const mod = await import('../../../../scraper/src/classifier/classifier.js');
  return {
    classifyAccount: mod.classifyAccount as (args: any) => Promise<any>,
    classifyWithGemini: mod.classifyWithGemini as (signals: any, ruleTop: any, apiKey?: string) => Promise<any>,
  };
}

const prisma = new PrismaClient();

type ReclassifyRequestBody = {
  usernames?: string[] | string; // CSV文字列または配列
  onlyMissing?: boolean;         // 未分類のみ対象
  limit?: number;                // 最大処理件数（デフォルト100）
  sinceDays?: number;            // 投稿取得の期間（過去N日、省略可）
  dryRun?: boolean;              // 更新せず結果のみ返す
  useGemini?: boolean;           // Gemini連携を使用
  geminiKey?: string;            // APIキー（環境変数の代替）
};

function parseParams(req: NextApiRequest): Required<Omit<ReclassifyRequestBody, 'usernames'>> & { usernames?: string[] | string, geminiKey?: string } {
  if (req.method === 'GET') {
    const q = req.query || {};
    return {
      usernames: typeof q.usernames === 'string' ? q.usernames : Array.isArray(q.usernames) ? q.usernames.join(',') : undefined,
      onlyMissing: q.onlyMissing === undefined ? true : String(q.onlyMissing).toLowerCase() !== 'false',
      limit: q.limit === undefined ? 100 : Math.max(1, Number(q.limit as string) || 100),
      sinceDays: q.sinceDays === undefined ? undefined : Math.max(0, Number(q.sinceDays as string) || 0),
      dryRun: String(q.dryRun).toLowerCase() === 'true',
      useGemini: String(q.useGemini).toLowerCase() === 'true',
      geminiKey: typeof q.geminiKey === 'string' ? (q.geminiKey as string) : undefined,
    };
  }
  const body = (typeof req.body === 'object' && req.body ? (req.body as ReclassifyRequestBody) : {}) as ReclassifyRequestBody;
  return {
    usernames: body.usernames,
    onlyMissing: body.onlyMissing === undefined ? true : !!body.onlyMissing,
    limit: body.limit === undefined ? 100 : Math.max(1, Number(body.limit) || 100),
    sinceDays: body.sinceDays === undefined ? undefined : Math.max(0, Number(body.sinceDays) || 0),
    dryRun: !!body.dryRun,
    useGemini: !!body.useGemini,
    geminiKey: body.geminiKey,
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'POST/GETのみ許可されています' });
  }

  const { usernames, onlyMissing, limit, sinceDays, dryRun, useGemini, geminiKey } = parseParams(req);

  // ユーザー名配列を整形
  const usernameList: string[] = Array.isArray(usernames)
    ? (usernames as string[])
    : (typeof usernames === 'string' && usernames.trim().length > 0
        ? usernames.split(',').map((s) => s.trim()).filter(Boolean)
        : []);

  try {
    const { classifyAccount, classifyWithGemini } = await getClassifier();

    // 対象プロフィールの取得条件
    const where: any = {};
    if (usernameList.length > 0) {
      where.username = { in: usernameList };
    } else if (onlyMissing) {
      // 未分類（categoryがnull、またはtagsが空配列）を優先的に処理
      where.OR = [
        { category: null },
        { tags: { equals: [] as string[] } },
      ];
    }

    const profiles = await prisma.threadsProfile.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: typeof limit === 'number' && limit > 0 ? limit : 100,
    });

    // 期間フィルタ
    const sinceDate = typeof sinceDays === 'number' && sinceDays > 0
      ? new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000)
      : null;

    const results: Array<any> = [];
    let updatedCount = 0;

    for (const profile of profiles) {
      const username = profile.username;

      // 関連投稿の取得（最大100件、期間指定があればフィルタ）
      const posts = await prisma.post.findMany({
        where: {
          author: username,
          ...(sinceDate ? { publishedAt: { gte: sinceDate } } : {}),
        },
        orderBy: { publishedAt: 'desc' },
        take: 100,
      });

      const postInputs = posts.map((p) => ({ content: p.content || '' }));

      // ルールベース分類の実行
      const classification = await classifyAccount({
        profile: { displayName: profile.displayName || '', bio: profile.bio || '' },
        posts: postInputs,
        meta: {},
      });

      // Gemini連携（オプション）
      let finalCategory = classification?.primaryCategory?.name || null;
      let finalTags = Array.isArray(classification?.tags) ? classification.tags.map((t: any) => t.name) : [];
      let finalConfidence = classification?.confidence ?? null;
      if (useGemini && classifyWithGemini) {
        const signals = {
          profile: { displayName: profile.displayName || '', bio: profile.bio || '' },
          posts: postInputs,
          meta: {},
        };
        const ruleTop = {
          primaryCategory: classification?.primaryCategory || null,
          tags: finalTags,
          confidence: finalConfidence,
        };
        const g = await classifyWithGemini(signals, ruleTop, geminiKey);
        if (g && g.primaryCategory) {
          finalCategory = g.primaryCategory?.name || finalCategory;
          finalTags = Array.isArray(g.tags) ? g.tags.map((t: any) => (typeof t === 'string' ? t : t.name)).filter(Boolean) : finalTags;
          finalConfidence = typeof g.confidence === 'number' ? g.confidence : finalConfidence;
        }
      }

      results.push({
        username,
        displayName: profile.displayName,
        prevCategory: profile.category,
        prevTags: profile.tags,
        newCategory: finalCategory,
        newTags: finalTags,
        confidence: finalConfidence,
      });

      if (!dryRun) {
        await prisma.threadsProfile.update({
          where: { username },
          data: {
            category: finalCategory ?? profile.category ?? null,
            tags: Array.isArray(finalTags) && finalTags.length > 0 ? finalTags : (profile.tags || []),
            updatedAt: new Date(),
          },
        });
        updatedCount++;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        processed: profiles.length,
        updated: dryRun ? 0 : updatedCount,
        dryRun,
        sinceDays: sinceDays ?? null,
        results,
      },
    });
  } catch (error: any) {
    console.error('再分類APIエラー:', error);
    return res.status(500).json({ success: false, error: error?.message || 'Unknown error' });
  } finally {
    await prisma.$disconnect();
  }
}