// Inspect results for keyword "ビジネス" from Apify dataset and Prisma DB
const fs = require('fs');
const path = require('path');

async function readApifyProfiles() {
  const result = {
    profilesCount: 0,
    samples: [],
    postsTotal: 0,
    postsMetrics: { likes: 0, replies: 0, reposts: 0, comments: 0 },
    error: null,
  };

  try {
    const p = path.join(
      'scraper',
      'apify_storage',
      'datasets',
      'default',
      'all_profiles.json'
    );
    const txt = fs.readFileSync(p, 'utf8');
    const arr = JSON.parse(txt);
    const items = Array.isArray(arr)
      ? arr.filter((x) => x && x.searchKeyword === 'ビジネス')
      : [];
    result.profilesCount = items.length;
    result.samples = items.slice(0, 3).map((x) => ({
      username: x.username,
      url: x.url,
      followersCount: x.followersCount,
      recentPostsCount: x.recentPostsCount,
      averageLikes: x.averageLikes,
      engagementRate: x.engagementRate,
      hasQuotePostInLastWeek: x.hasQuotePostInLastWeek,
      hasReplyToReply: x.hasReplyToReply,
      scrapedAt: x.scrapedAt,
      postsCount: Array.isArray(x.posts) ? x.posts.length : 0,
    }));
    let totalPosts = 0;
    const metrics = { likes: 0, replies: 0, reposts: 0, comments: 0 };
    for (const x of items) {
      if (Array.isArray(x.posts)) {
        totalPosts += x.posts.length;
        for (const p of x.posts) {
          metrics.likes += typeof p.likes === 'number' ? p.likes : 0;
          metrics.replies += typeof p.replies === 'number' ? p.replies : 0;
          metrics.reposts += typeof p.reposts === 'number' ? p.reposts : 0;
          metrics.comments += typeof p.comments === 'number' ? p.comments : 0;
        }
      }
    }
    result.postsTotal = totalPosts;
    result.postsMetrics = metrics;
  } catch (e) {
    result.error = e && e.message ? e.message : String(e);
  }

  return result;
}

async function readPrismaData() {
  const result = {
    keywordId: null,
    keywordExists: false,
    postsCount: 0,
    postsMetrics: { likes: 0, replies: 0, reposts: 0, comments: 0 },
    topAuthors: [],
    profilesCount: 0,
    topProfiles: [],
    collectionRuns: 0,
    latestRun: null,
    error: null,
  };

  try {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();

    // Keyword
    const kw = await prisma.keyword.findUnique({ where: { keyword: 'ビジネス' } });
    if (!kw) {
      result.keywordExists = false;
      await prisma.$disconnect();
      return result;
    }
    result.keywordExists = true;
    result.keywordId = kw.id;

    // Posts count and metrics
    const posts = await prisma.post.findMany({
      where: { keywordId: kw.id },
      select: { author: true, metadata: true },
    });
    result.postsCount = posts.length;
    const metrics = { likes: 0, replies: 0, reposts: 0, comments: 0 };
    const authorCounts = new Map();
    for (const p of posts) {
      const m = p.metadata || {};
      metrics.likes += typeof m.likes === 'number' ? m.likes : 0;
      metrics.replies += typeof m.replies === 'number' ? m.replies : 0;
      metrics.reposts += typeof m.reposts === 'number' ? m.reposts : 0;
      metrics.comments += typeof m.comments === 'number' ? m.comments : 0;
      authorCounts.set(p.author, (authorCounts.get(p.author) || 0) + 1);
    }
    result.postsMetrics = metrics;
    result.topAuthors = Array.from(authorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([author, count]) => ({ author, count }));

    // Profiles linked via category = keyword
    const profiles = await prisma.threadsProfile.findMany({
      where: { category: 'ビジネス' },
      orderBy: { engagementRate: 'desc' },
      select: {
        username: true,
        url: true,
        followers: true,
        recentPosts: true,
        avgLikes: true,
        engagementRate: true,
      },
      take: 5,
    });
    result.profilesCount = await prisma.threadsProfile.count({ where: { category: 'ビジネス' } });
    result.topProfiles = profiles.map((p) => ({
      username: p.username,
      url: p.url,
      followers: Number(p.followers),
      recentPosts: p.recentPosts,
      avgLikes: p.avgLikes,
      engagementRate: p.engagementRate,
    }));

    // Collection history runs
    result.collectionRuns = await prisma.collectionHistory.count({ where: { keywordId: kw.id } });
    const latest = await prisma.collectionHistory.findFirst({
      where: { keywordId: kw.id },
      orderBy: { createdAt: 'desc' },
      select: { status: true, startTime: true, endTime: true, accountsCollected: true },
    });
    result.latestRun = latest
      ? {
          status: latest.status,
          startTime: latest.startTime,
          endTime: latest.endTime,
          accountsCollected: latest.accountsCollected,
        }
      : null;

    await prisma.$disconnect();
  } catch (e) {
    result.error = e && e.message ? e.message : String(e);
  }

  return result;
}

async function main() {
  const apify = await readApifyProfiles();
  const prisma = await readPrismaData();
  console.log('APIFY_RESULTS', JSON.stringify(apify, null, 2));
  console.log('PRISMA_RESULTS', JSON.stringify(prisma, null, 2));
}

main().catch((e) => {
  console.error('INSPECT_ERROR', e);
  process.exit(1);
});