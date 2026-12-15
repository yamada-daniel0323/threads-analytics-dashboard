import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  
  console.log(`[API REQUEST] ${req.method} /api/admin/accounts/${id}/tags`);

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'Invalid account ID' });
  }

  if (req.method !== 'PUT') {
    res.setHeader('Allow', ['PUT']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { tags } = req.body;

    // タグの検証
    if (!Array.isArray(tags)) {
      return res.status(400).json({ error: 'Tags must be an array' });
    }

    // 各タグが文字列であることを確認
    if (!tags.every(tag => typeof tag === 'string')) {
      return res.status(400).json({ error: 'All tags must be strings' });
    }

    // アカウントの存在確認
    const account = await prisma.threadsProfile.findUnique({
      where: { id }
    });

    if (!account) {
      return res.status(404).json({ error: 'Account not found' });
    }

    // タグを更新
    const updatedAccount = await prisma.threadsProfile.update({
      where: { id },
      data: {
        tags: tags,
        updatedAt: new Date(),
      }
    });

    // BigIntを文字列に変換してレスポンス
    const responseAccount = {
      ...updatedAccount,
      followers: updatedAccount.followers ? updatedAccount.followers.toString() : '0',
      following: updatedAccount.following ? updatedAccount.following.toString() : '0',
    };

    console.log(`[API SUCCESS] Tags updated for account ${id}:`, tags);
    
    res.status(200).json({
      success: true,
      data: responseAccount,
      message: 'Tags updated successfully'
    });

  } catch (error) {
    console.error(`[API ERROR] Failed to update tags for account ${id}:`, error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: 'Failed to update tags'
    });
  } finally {
    await prisma.$disconnect();
  }
}