import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';
import { cleanPostContent } from '../../../../../src/utils/helpers';

const prisma = new PrismaClient();

interface PostItem {
  id: string;
  url: string;
  content: string;
  author: string;
  publishedAt: string;
  likes: number;
  replies: number;
  reposts: number;
  comments: number;
  createdAt: string;
  date: string;
}

interface PostsResponse {
  posts: PostItem[];
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ApiResponse<PostsResponse>>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed'
    });
  }

  try {
    const { id } = req.query;

    // アカウントが存在するかチェック
    const account = await prisma.threadsProfile.findUnique({
      where: { id: id as string }
    });

    if (!account) {
      return res.status(404).json({
        success: false,
        error: 'Account not found'
      });
    }

    // キーワードが設定されている場合はそのキーワードに紐づく投稿を優先（作者は必須）
    let keywordId: number | undefined = undefined;
    if (account.category) {
      const keyword = await prisma.keyword.findFirst({
        where: { keyword: account.category }
      });
      if (keyword) keywordId = keyword.id;
    }

    const whereClause: any = {
      author: account.username,
      platform: 'threads'
    };
    if (keywordId) whereClause.keywordId = keywordId;

    const postsRaw = await prisma.post.findMany({
      where: whereClause,
      orderBy: { publishedAt: 'desc' },
      take: 100
    });



    const posts: PostItem[] = postsRaw.map((p: any) => {
      const md = (p.metadata || {}) as any;
      const likes = typeof md.likes === 'number' ? md.likes : 0;
      const replies = typeof md.replies === 'number' ? md.replies : 0;
      const reposts = typeof md.reposts === 'number' ? md.reposts : 0;
      const comments = typeof md.comments === 'number' ? md.comments : replies;

      return {
        id: p.id,
        url: p.url,
        content: cleanPostContent(p.content),
        author: p.author,
        publishedAt: p.publishedAt ? new Date(p.publishedAt).toISOString() : '',
        likes,
        replies,
        reposts,
        comments,
        createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : new Date().toISOString(),
        date: p.publishedAt ? new Date(p.publishedAt).toISOString() : ''
      };
    });

    return res.status(200).json({
      success: true,
      data: { posts }
    });

  } catch (error) {
    console.error('Account posts API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  } finally {
    await prisma.$disconnect();
  }
}