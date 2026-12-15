import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    switch (req.method) {
      case 'GET':
        return await handleGet(req, res);
      case 'POST':
        return await handlePost(req, res);
      default:
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Keywords API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function handleGet(req: NextApiRequest, res: NextApiResponse) {
  const {
    page = '1',
    limit = '100',
    status,
    isActive,
    search,
    sortBy = 'updatedAt',
    sortOrder = 'desc',
    id
  } = req.query;

  const pageNum = parseInt(page as string);
  const limitNum = parseInt(limit as string);
  const skip = (pageNum - 1) * limitNum;

  // フィルター条件の構築
  const where: any = {};

  if (id) {
    where.id = parseInt(id as string);
  }

  if (status) {
    where.status = status;
  }

  if (isActive !== undefined) {
    where.isActive = isActive === 'true';
  }

  if (search) {
    where.keyword = {
      contains: search as string,
      mode: 'insensitive'
    };
  }

  // ソート条件の構築
  const orderBy: any = {};
  orderBy[sortBy as string] = sortOrder;

  const [keywords, total] = await Promise.all([
    prisma.keyword.findMany({
      where,
      orderBy,
      skip,
      take: limitNum,
      include: {
        _count: {
          select: {
            collectionHistory: true
          }
        }
      }
    }),
    prisma.keyword.count({ where })
  ]);

  // レスポンス形式に変換
  const formattedKeywords = keywords.map(keyword => ({
    id: keyword.id,
    keyword: keyword.keyword,
    isActive: keyword.isActive,
    status: keyword.status,
    lastExecution: keyword.lastExecution?.toISOString(),
    recentCount: keyword.recentCount,
    totalCount: keyword.totalCount,
    schedule: keyword.schedule,
    priority: keyword.priority,
    createdAt: keyword.createdAt.toISOString(),
    updatedAt: keyword.updatedAt.toISOString()
  }));

  const pagination = {
    page: pageNum,
    limit: limitNum,
    total,
    totalPages: Math.ceil(total / limitNum)
  };

  res.status(200).json({
    success: true,
    data: {
      keywords: formattedKeywords,
      pagination
    }
  });
}

async function handlePost(req: NextApiRequest, res: NextApiResponse) {
  const {
    keyword,
    schedule = 'manual',
    priority = 'normal',
    isActive = true
  } = req.body;

  if (!keyword || typeof keyword !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'キーワードは必須です'
    });
  }

  // 重複チェック
  const existingKeyword = await prisma.keyword.findFirst({
    where: {
      keyword: keyword.trim()
    }
  });

  if (existingKeyword) {
    return res.status(400).json({
      success: false,
      error: 'このキーワードは既に存在します'
    });
  }

  const newKeyword = await prisma.keyword.create({
    data: {
      keyword: keyword.trim(),
      isActive,
      status: 'waiting',
      schedule,
      priority,
      recentCount: 0,
      totalCount: 0
    }
  });

  res.status(201).json({
    success: true,
    data: {
      keyword: {
        id: newKeyword.id,
        keyword: newKeyword.keyword,
        isActive: newKeyword.isActive,
        status: newKeyword.status,
        lastExecution: newKeyword.lastExecution?.toISOString(),
        recentCount: newKeyword.recentCount,
        totalCount: newKeyword.totalCount,
        schedule: newKeyword.schedule,
        priority: newKeyword.priority,
        createdAt: newKeyword.createdAt.toISOString(),
        updatedAt: newKeyword.updatedAt.toISOString()
      }
    }
  });
}