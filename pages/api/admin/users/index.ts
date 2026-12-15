import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../../src/lib/prisma';

interface User {
  id: string;
  name: string | null;
  email: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

interface UserResponse {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  threadsUsername: string;
  threadsFollowers: string;
  status: 'free' | 'premium' | 'cancelled';
  statusDescription: string;
  registrationDate: string;
  lastLogin: string;
}

interface UsersApiResponse {
  users: UserResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalUsers: number;
    adminUsers: number;
    premiumUsers: number;
    freeUsers: number;
  };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method === 'GET') {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const search = req.query.search as string || '';
      const status = (req.query.status as string) || '';
      const role = (req.query.role as string) || '';
      const verified = (req.query.verified as string) || '';
      const dateFrom = (req.query.dateFrom as string) || '';
      const dateTo = (req.query.dateTo as string) || '';
      const sort = (req.query.sort as string) || 'createdAt';

      const skip = (page - 1) * limit;

      // 検索条件の構築
      const where: any = {};
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } }
        ];
      }

      // ロールフィルタ（role または status=admin|user のエイリアス）
      if (role) {
        const roleUpper = role.toUpperCase();
        if (roleUpper === 'ADMIN' || roleUpper === 'USER') {
          where.role = roleUpper;
        }
      } else if (status) {
        if (status.toLowerCase() === 'admin') {
          where.role = 'ADMIN';
        } else if (status.toLowerCase() === 'user') {
          where.role = 'USER';
        }
      }

      // メール検証済みフィルタ
      if (verified) {
        if (verified === 'true') {
          where.emailVerified = { not: null };
        } else if (verified === 'false') {
          where.emailVerified = null;
        }
      }

      // 作成日範囲フィルタ
      if (dateFrom || dateTo) {
        where.createdAt = {};
        if (dateFrom) {
          const from = new Date(dateFrom);
          if (!isNaN(from.getTime())) {
            where.createdAt.gte = from;
          }
        }
        if (dateTo) {
          const to = new Date(dateTo);
          if (!isNaN(to.getTime())) {
            where.createdAt.lte = to;
          }
        }
      }

      // ユーザー一覧の取得
      const [users, totalCount] = await Promise.all([
        prisma.user.findMany({
          where,
          skip,
          take: limit,
          orderBy: (() => {
            const validSort = ['createdAt', 'updatedAt', 'name', 'email'];
            const sortField = validSort.includes(sort) ? sort : 'createdAt';
            return { [sortField]: 'desc' } as any;
          })(),
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            createdAt: true,
            updatedAt: true
          }
        }),
        prisma.user.count({ where })
      ]);

      // 統計情報の取得
      const [totalUsers, adminUsers] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { role: 'ADMIN' } })
      ]);

      // レスポンス用にデータを変換
      const transformedUsers: UserResponse[] = users.map(user => ({
        id: user.id,
        name: user.name || 'Unknown',
        email: user.email,
        isAdmin: user.role === 'ADMIN',
        threadsUsername: `@${user.email.split('@')[0]}`, // 仮のThreadsユーザー名
        threadsFollowers: '500 - 2.1K', // 仮のフォロワー数
        status: 'free' as const, // 仮のステータス
        statusDescription: '無料プラン',
        registrationDate: user.createdAt.toISOString().split('T')[0],
        lastLogin: user.updatedAt.toISOString().split('T')[0]
      }));

      const response: UsersApiResponse = {
        users: transformedUsers,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit)
        },
        summary: {
          totalUsers,
          adminUsers,
          premiumUsers: 0, // 仮の値
          freeUsers: totalUsers - adminUsers
        }
      };

      res.status(200).json(response);
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({ error: 'ユーザー一覧の取得に失敗しました' });
    }
  } else if (req.method === 'POST') {
    try {
      const { name, email, role } = req.body;

      if (!email) {
        return res.status(400).json({ error: 'メールアドレスは必須です' });
      }

      const newUser = await prisma.user.create({
        data: {
          name,
          email,
          role: role || 'USER'
        }
      });

      res.status(201).json({ user: newUser });
    } catch (error) {
      console.error('Error creating user:', error);
      res.status(500).json({ error: 'ユーザーの作成に失敗しました' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}