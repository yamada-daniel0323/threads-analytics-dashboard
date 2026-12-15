import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  
  console.log(`[API REQUEST] ${req.method} /api/admin/accounts/${id}/refresh`);

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'Invalid account ID' });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // アカウントの存在確認
    const account = await prisma.threadsProfile.findUnique({
      where: { id }
    });

    if (!account) {
      return res.status(404).json({ error: 'Account not found' });
    }

    // データ更新処理をシミュレート（実際の実装では外部APIを呼び出し）
    // ここでは最終更新日時を現在時刻に更新
    const updatedAccount = await prisma.threadsProfile.update({
      where: { id },
      data: {
        updatedAt: new Date(),
        // 実際の実装では、Threadsから最新データを取得して更新
        // followers: newFollowersCount,
        // following: newFollowingCount,
        // bio: newBio,
        // avatar: newAvatar,
        // etc...
      }
    });

    // BigIntを文字列に変換
    const responseAccount = {
      ...updatedAccount,
      followers: updatedAccount.followers ? updatedAccount.followers.toString() : '0',
      following: updatedAccount.following ? updatedAccount.following.toString() : '0',
    };

    console.log(`[API SUCCESS] Account ${id} refreshed successfully`);
    
    return res.status(200).json({
      message: 'Account data refreshed successfully',
      account: responseAccount,
      refreshedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Refresh API Error:', error);
    return res.status(500).json({ 
      error: 'Failed to refresh account data',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  } finally {
    await prisma.$disconnect();
  }
}