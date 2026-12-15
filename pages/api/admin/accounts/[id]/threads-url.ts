import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  
  console.log(`[API REQUEST] ${req.method} /api/admin/accounts/${id}/threads-url`);

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'Invalid account ID' });
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // アカウント情報を取得
    const account = await prisma.threadsProfile.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        url: true
      }
    });

    if (!account) {
      return res.status(404).json({ error: 'Account not found' });
    }

    // ThreadsのURLを生成
    let threadsUrl = account.url;
    
    // URLが既にThreadsのURLでない場合は、usernameからThreadsのURLを生成
    if (!threadsUrl || !threadsUrl.includes('threads.net')) {
      // usernameから@を除去
      const cleanUsername = account.username.replace('@', '');
      threadsUrl = `https://www.threads.net/@${cleanUsername}`;
    }

    // URLの妥当性をチェック
    try {
      new URL(threadsUrl);
    } catch (urlError) {
      console.error('Invalid URL generated:', threadsUrl);
      return res.status(400).json({ 
        error: 'Invalid Threads URL',
        details: 'Could not generate a valid Threads URL for this account'
      });
    }

    console.log(`[API SUCCESS] Threads URL generated for account ${id}: ${threadsUrl}`);
    
    return res.status(200).json({
      accountId: id,
      username: account.username,
      threadsUrl: threadsUrl,
      message: 'Threads URL retrieved successfully'
    });

  } catch (error) {
    console.error('Threads URL API Error:', error);
    return res.status(500).json({ 
      error: 'Failed to get Threads URL',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  } finally {
    await prisma.$disconnect();
  }
}