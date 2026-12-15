import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../../src/lib/prisma';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const { id } = req.query;

  if (typeof id !== 'string') {
    return res.status(400).json({ error: '無効なユーザーIDです' });
  }

  if (req.method === 'GET') {
    try {
      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true
        }
      });

      if (!user) {
        return res.status(404).json({ error: 'ユーザーが見つかりません' });
      }

      res.status(200).json({ user });
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({ error: 'ユーザー情報の取得に失敗しました' });
    }
  } else if (req.method === 'PUT') {
    try {
      const { name, email, role } = req.body;

      const updatedUser = await prisma.user.update({
        where: { id },
        data: {
          ...(name !== undefined && { name }),
          ...(email !== undefined && { email }),
          ...(role !== undefined && { role })
        }
      });

      res.status(200).json({ user: updatedUser });
    } catch (error) {
      console.error('Error updating user:', error);
      res.status(500).json({ error: 'ユーザー情報の更新に失敗しました' });
    }
  } else if (req.method === 'DELETE') {
    try {
      await prisma.user.delete({
        where: { id }
      });

      res.status(200).json({ message: 'ユーザーが削除されました' });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({ error: 'ユーザーの削除に失敗しました' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}