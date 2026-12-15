import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkPostsData() {
  try {
    // 投稿データの総数
    const postCount = await prisma.post.count();
    console.log('投稿データ総数:', postCount);
    
    // 最新の投稿データ5件
    const recentPosts = await prisma.post.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        keyword: true
      }
    });
    
    console.log('\n最新の投稿データ:');
    recentPosts.forEach(post => {
      console.log(`- ID: ${post.id}`);
      console.log(`  キーワード: ${post.keyword.keyword}`);
      console.log(`  投稿者: ${post.author}`);
      console.log(`  タイトル: ${post.title || 'なし'}`);
      console.log(`  作成日: ${post.createdAt}`);
      console.log('');
    });
    
    // キーワード別の投稿数
    const postsByKeyword = await prisma.post.groupBy({
      by: ['keywordId'],
      _count: {
        id: true
      },
      orderBy: {
        _count: {
          id: 'desc'
        }
      }
    });
    
    console.log('キーワード別投稿数:');
    for (const group of postsByKeyword) {
      const keyword = await prisma.keyword.findUnique({
        where: { id: group.keywordId }
      });
      console.log(`- ${keyword?.keyword}: ${group._count.id}件`);
    }
    
  } catch (error) {
    console.error('エラー:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkPostsData();