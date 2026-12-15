import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../pages/api/auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const settings = await prisma.userSettings.findUnique({ where: { userId } });
    return NextResponse.json({ settings: settings || null });
  } catch (error) {
    console.error('GET /api/settings error', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    // フィールドごとの存在確認（部分更新対応 & 明示的クリア可）
    const hasDisplayName = Object.prototype.hasOwnProperty.call(body || {}, 'displayName');
    const hasThreadsUsername = Object.prototype.hasOwnProperty.call(body || {}, 'threadsUsername');
    const hasSelectedRange = Object.prototype.hasOwnProperty.call(body || {}, 'selectedRange');
    const hasCustomFollowers = Object.prototype.hasOwnProperty.call(body || {}, 'customFollowers');
    const hasSelectedCategories = Object.prototype.hasOwnProperty.call(body || {}, 'selectedCategories');

    // サニタイズ
    const safeDisplayName = hasDisplayName
      ? (typeof body.displayName === 'string' && body.displayName.trim().length > 0
          ? body.displayName
          : null)
      : undefined;

    const safeUsername = hasThreadsUsername
      ? (typeof body.threadsUsername === 'string'
          ? body.threadsUsername.replace(/^@/, '').trim() || null
          : null)
      : undefined;

    const allowedRanges = new Set([
      '0〜100',
      '100〜500',
      '500〜1,000',
      '1,000〜3,000',
      '3,000〜10,000',
      '10,000以上',
      'その他',
    ]);
    const safeSelectedRange = hasSelectedRange
      ? (typeof body.selectedRange === 'string'
          ? (allowedRanges.has(body.selectedRange.trim()) ? body.selectedRange.trim() : null)
          : null)
      : undefined;

    const safeCustomFollowers = hasCustomFollowers
      ? (() => {
          const raw = body.customFollowers;
          if (raw === null) return null;
          let num: number | null = null;
          if (typeof raw === 'number') num = raw;
          else if (typeof raw === 'string' && raw.trim() !== '') {
            const parsed = Number(raw);
            if (!Number.isNaN(parsed)) num = parsed;
          }
          return Number.isFinite(num as number)
            ? Math.max(0, Math.floor(num as number))
            : null;
        })()
      : undefined;

    // selectedRange と customFollowers の整合性を担保
    const effectiveCustomFollowers = (() => {
      if (safeSelectedRange !== undefined && safeSelectedRange !== 'その他') {
        return null;
      }
      return safeCustomFollowers;
    })();

    const categories = hasSelectedCategories && Array.isArray(body.selectedCategories)
      ? Array.from(
          new Set(
            (body.selectedCategories as any[])
              .map((c) => (typeof c === 'string' ? c.trim() : ''))
              .filter((c) => c.length > 0)
          )
        ).slice(0, 3)
      : undefined;

    // create 用データ（未指定は undefined でスキップ / 既定値に任せる）
    const createData: any = {
      userId,
      ...(safeDisplayName !== undefined && { displayName: safeDisplayName ?? undefined }),
      ...(safeUsername !== undefined && { threadsUsername: safeUsername ?? undefined }),
      ...(safeSelectedRange !== undefined && { selectedRange: safeSelectedRange ?? undefined }),
      ...(effectiveCustomFollowers !== undefined && { customFollowers: effectiveCustomFollowers ?? undefined }),
      ...(categories !== undefined && { selectedCategories: categories }),
    };

    // update 用データ（キーが存在する場合のみ更新。null 指定時は明示的にクリア）
    const updateData: any = {
      ...(safeDisplayName !== undefined && { displayName: safeDisplayName }),
      ...(safeUsername !== undefined && { threadsUsername: safeUsername }),
      ...(safeSelectedRange !== undefined && { selectedRange: safeSelectedRange }),
      // selectedRange 更新で『その他』以外に変わった場合はcustomFollowersをクリア
      ...(safeSelectedRange !== undefined && safeSelectedRange !== 'その他' && { customFollowers: null }),
      ...(effectiveCustomFollowers !== undefined && safeSelectedRange === 'その他' && { customFollowers: effectiveCustomFollowers }),
      ...(categories !== undefined && { selectedCategories: categories }),
    };

    const settings = await prisma.userSettings.upsert({
      where: { userId },
      create: createData,
      update: updateData,
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('PUT /api/settings error', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}