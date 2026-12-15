import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  const followersParam = searchParams.get("followers");

  if (!userId && !followersParam) {
    return NextResponse.json({ error: "userId or followers is required" }, { status: 400 });
  }

  // ユーザーのフォロワー数を取得（userId優先、なければfollowersParamを使用）
  let userFollowerCount: number | null = null;
  let userNotFound = false;
  if (userId) {
    const user = await prisma.threadsProfile.findFirst({
      where: { id: userId },
      select: { id: true, followers: true },
    });

    if (!user) {
      userNotFound = true;
    } else {
      userFollowerCount = Number(user.followers);
    }
  }

  if ((userFollowerCount === null || Number.isNaN(userFollowerCount)) && followersParam) {
    const f = Number(followersParam);
    if (!Number.isNaN(f) && f > 0) {
      userFollowerCount = f;
    }
  }

  if (userFollowerCount === null || Number.isNaN(userFollowerCount)) {
    return NextResponse.json({ error: userNotFound ? "User not found" : "Invalid followers value" }, { status: userNotFound ? 404 : 400 });
  }

  const candidates = await prisma.threadsProfile.findMany({
    where: userId ? { id: { not: userId } } : {},
    select: {
      id: true,
      username: true,
      followers: true,
      engagementRate: true,
      recentPosts: true,
      displayName: true,
      bio: true,
      avatar: true,
      url: true,
      category: true,
    },
  });
  
  // ユーザーのお気に入り一覧を取得しておすすめに反映
  let favoriteIdSet: Set<string> = new Set();
  if (userId) {
    try {
      const favorites = await prisma.userFavorite.findMany({
        where: { userId: String(userId) },
        select: { profileId: true },
      });
      favoriteIdSet = new Set(favorites.map((f) => String(f.profileId)));
    } catch (e) {
      // 失敗時はお気に入りなしとして続行
      favoriteIdSet = new Set();
    }
  }
  
  const idealCandidates = candidates.filter((c) => {
    const candidateFollowerCount = Number(c.followers);
    const ratio = candidateFollowerCount / (userFollowerCount || 1);
    
    if (userFollowerCount < 5000) {
      return ratio >= 2 && ratio <= 5;
    } else {
      return ratio >= 1.5 && ratio <= 2.5;
    }
  });

  const scored = idealCandidates.map((c) => {
    const followers_count = Number(c.followers ?? 0);
    const engagement_rate = typeof c.engagementRate === 'number' ? c.engagementRate : Number((c as any).engagementRate ?? 0);
    const active_days = Math.floor(Math.random() * 30) + 1; // 仮の値
    const score = engagement_rate * 0.8 + active_days / 30 * 0.2;

    // BigInt や Decimal を含む生の Prisma オブジェクトは返さない
    return {
      id: String(c.id),
      username: c.username ?? null,
      displayName: (c as any).displayName ?? null,
      bio: (c as any).bio ?? null,
      avatar: (c as any).avatar ?? null,
      url: (c as any).url ?? null,
      category: (c as any).category ?? null,
      followers_count,
      engagement_rate,
      active_days,
      score,
      isBookmarked: favoriteIdSet.has(String(c.id)),
    };
  });

  const recommendations = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);

  return NextResponse.json({ recommendations });
}