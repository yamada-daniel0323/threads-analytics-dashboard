import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { id } = req.query;
    const keywordId = parseInt(id as string);

    if (isNaN(keywordId)) {
      return res.status(400).json({ success: false, error: 'Invalid keyword ID' });
    }

    switch (req.method) {
      case 'GET':
        return await handleGet(req, res, keywordId);
      case 'PUT':
      case 'PATCH':
        return await handleUpdate(req, res, keywordId);
      case 'DELETE':
        return await handleDelete(req, res, keywordId);
      default:
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Keyword API error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function handleGet(req: NextApiRequest, res: NextApiResponse, keywordId: number) {
  const keyword = await prisma.keyword.findUnique({
    where: { id: keywordId }
  });

  if (!keyword) {
    return res.status(404).json({
      success: false,
      error: 'キーワードが見つかりません'
    });
  }

  res.status(200).json({
    success: true,
    data: {
      keyword: {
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
      }
    }
  });
}

async function handleUpdate(req: NextApiRequest, res: NextApiResponse, keywordId: number) {
  const {
    keyword: keywordText,
    isActive,
    schedule,
    priority,
    status
  } = req.body;

  // キーワードの存在確認
  const existingKeyword = await prisma.keyword.findUnique({
    where: { id: keywordId }
  });

  if (!existingKeyword) {
    return res.status(404).json({
      success: false,
      error: 'キーワードが見つかりません'
    });
  }

  // 更新データの準備
  const updateData: any = {};
  
  if (keywordText !== undefined) {
    // キーワード名の重複チェック（自分以外）
    const duplicateKeyword = await prisma.keyword.findFirst({
      where: {
        keyword: keywordText.trim(),
        id: { not: keywordId }
      }
    });

    if (duplicateKeyword) {
      return res.status(400).json({
        success: false,
        error: 'このキーワードは既に存在します'
      });
    }

    updateData.keyword = keywordText.trim();
  }

  if (isActive !== undefined) {
    updateData.isActive = isActive;
  }

  if (schedule !== undefined) {
    updateData.schedule = schedule;
  }

  if (priority !== undefined) {
    updateData.priority = priority;
  }

  // statusの更新（許可するのは安全な状態のみ）
  // ユーザー要望: トグルONでwaiting、OFFでもwaitingにしてUIが「無効」表示になるよう同期
  if (status !== undefined) {
    const allowed = ['waiting'];
    if (typeof status === 'string' && allowed.includes(status)) {
      updateData.status = status;
    }
  }

  const updatedKeyword = await prisma.keyword.update({
    where: { id: keywordId },
    data: updateData
  });

  res.status(200).json({
    success: true,
    data: {
      keyword: {
        id: updatedKeyword.id,
        keyword: updatedKeyword.keyword,
        isActive: updatedKeyword.isActive,
        status: updatedKeyword.status,
        lastExecution: updatedKeyword.lastExecution?.toISOString(),
        recentCount: updatedKeyword.recentCount,
        totalCount: updatedKeyword.totalCount,
        schedule: updatedKeyword.schedule,
        priority: updatedKeyword.priority,
        createdAt: updatedKeyword.createdAt.toISOString(),
        updatedAt: updatedKeyword.updatedAt.toISOString()
      }
    }
  });
}

async function handleDelete(req: NextApiRequest, res: NextApiResponse, keywordId: number) {
  // キーワードの存在確認
  const existingKeyword = await prisma.keyword.findUnique({
    where: { id: keywordId }
  });

  if (!existingKeyword) {
    return res.status(404).json({
      success: false,
      error: 'キーワードが見つかりません'
    });
  }

  // 関連する収集履歴も削除
  await prisma.collectionHistory.deleteMany({
    where: { keywordId: keywordId }
  });

  // 関連する投稿も削除
  await prisma.post.deleteMany({
    where: { keywordId: keywordId }
  });

  // キーワードを削除
  await prisma.keyword.delete({
    where: { id: keywordId }
  });

  res.status(200).json({
    success: true,
    data: {
      message: 'キーワードが削除されました'
    }
  });
}