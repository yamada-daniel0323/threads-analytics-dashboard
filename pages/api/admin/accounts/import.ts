import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient, ProfileStatus } from '@prisma/client';

const prisma = new PrismaClient();

type ImportMode = 'manual' | 'csv';

interface CsvAccountItem {
  username: string;
  displayName?: string;
  category?: string;
  status?: ProfileStatus;
  priority?: 'high' | 'normal' | 'low';
}

function sanitizeUsername(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withoutAt = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  // 許容: 英数字、アンダースコア、ドット
  const valid = withoutAt.match(/^[A-Za-z0-9_\.]+$/);
  return valid ? withoutAt : null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { mode, usernames, items, defaultStatus, defaultPriority, defaultCategory } = req.body as {
      mode: ImportMode;
      usernames?: string[];
      items?: CsvAccountItem[];
      defaultStatus?: ProfileStatus;
      defaultPriority?: 'high' | 'normal' | 'low';
      defaultCategory?: string;
    };

    if (!mode || (mode !== 'manual' && mode !== 'csv')) {
      return res.status(400).json({ success: false, error: 'Invalid mode' });
    }

    if (mode === 'manual') {
      if (!Array.isArray(usernames)) {
        return res.status(400).json({ success: false, error: 'usernames must be an array' });
      }

      const cleaned = usernames
        .map(sanitizeUsername)
        .filter((u): u is string => !!u);

      // 最大100件に制限（UI側に合わせる）
      const limited = cleaned.slice(0, 100);

      if (limited.length === 0) {
        return res.status(400).json({ success: false, error: 'No valid usernames provided' });
      }

      // 既存をチェックし重複を除外
      const existing = await prisma.threadsProfile.findMany({
        where: { username: { in: limited } },
        select: { username: true }
      });
      const existingSet = new Set(existing.map(e => e.username));
      const toCreate = limited.filter(u => !existingSet.has(u));

      const createData = toCreate.map(u => ({
        username: u,
        url: `https://www.threads.net/@${u}`,
        followers: BigInt(0),
        following: BigInt(0),
        status: (defaultStatus || 'PUBLISHED') as ProfileStatus,
        priority: defaultPriority || 'normal',
        category: defaultCategory || null,
      }));

      let createdCount = 0;
      let createdAccountIds: string[] = [];
      if (createData.length > 0) {
        const result = await prisma.threadsProfile.createMany({
          data: createData,
          skipDuplicates: true,
        });
        createdCount = result.count;
        // 作成されたアカウントのIDを取得
        const createdRecords = await prisma.threadsProfile.findMany({
          where: { username: { in: toCreate } },
          select: { id: true, username: true }
        });
        createdAccountIds = createdRecords.map(r => r.id);
      }

      return res.status(200).json({
        success: true,
        data: {
          created: createdCount,
          duplicates: limited.length - createdCount,
          requested: limited.length,
          createdUsernames: toCreate,
          createdAccountIds,
          duplicateUsernames: limited.filter(u => existingSet.has(u)),
        }
      });
    }

    if (mode === 'csv') {
      if (!Array.isArray(items)) {
        return res.status(400).json({ success: false, error: 'items must be an array' });
      }

      // CSVはクライアント側でパース済みを想定
      const normalized = items
        .map(item => {
          const u = sanitizeUsername(item.username);
          if (!u) return null;
          return {
            username: u,
            displayName: item.displayName?.trim() || undefined,
            category: (item.category || defaultCategory || '').trim() || undefined,
            status: (item.status || defaultStatus || 'PUBLISHED') as ProfileStatus,
            priority: item.priority || defaultPriority || 'normal',
          };
        })
        .filter((v): v is Required<CsvAccountItem> => v !== null) // usernameは必須
        .slice(0, 500); // 負荷軽減のため一括最大500件に制限

      if (normalized.length === 0) {
        return res.status(400).json({ success: false, error: 'No valid items provided' });
      }

      const usernamesList = normalized.map(i => i.username);
      const existing = await prisma.threadsProfile.findMany({
        where: { username: { in: usernamesList } },
        select: { username: true }
      });
      const existingSet = new Set(existing.map(e => e.username));
      const toCreate = normalized.filter(i => !existingSet.has(i.username));

      const createData = toCreate.map(i => ({
        username: i.username,
        displayName: i.displayName,
        url: `https://www.threads.net/@${i.username}`,
        followers: BigInt(0),
        following: BigInt(0),
        category: i.category || null,
        status: i.status,
        priority: i.priority,
      }));

      let createdCount = 0;
      let createdAccountIds: string[] = [];
      if (createData.length > 0) {
        const result = await prisma.threadsProfile.createMany({
          data: createData,
          skipDuplicates: true,
        });
        createdCount = result.count;
        // 作成されたアカウントのIDを取得
        const createdRecords = await prisma.threadsProfile.findMany({
          where: { username: { in: toCreate.map(i => i.username) } },
          select: { id: true, username: true }
        });
        createdAccountIds = createdRecords.map(r => r.id);
      }

      return res.status(200).json({
        success: true,
        data: {
          created: createdCount,
          duplicates: usernamesList.length - createdCount,
          requested: usernamesList.length,
          createdUsernames: toCreate.map(i => i.username),
          createdAccountIds,
          duplicateUsernames: usernamesList.filter(u => existingSet.has(u)),
        }
      });
    }

    return res.status(400).json({ success: false, error: 'Unsupported mode' });
  } catch (error) {
    console.error('Import API error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}