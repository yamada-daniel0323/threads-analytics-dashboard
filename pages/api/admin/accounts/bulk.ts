import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient, ProfileStatus } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { action, accountIds, data } = req.body;

    if (!action || !accountIds || !Array.isArray(accountIds)) {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    switch (action) {
      case 'delete':
        return await bulkDelete(accountIds, res);
      case 'updateStatus':
        return await bulkUpdateStatus(accountIds, data.status, res);
      case 'updatePriority':
        return await bulkUpdatePriority(accountIds, data.priority, res);
      case 'updateCategory':
        return await bulkUpdateCategory(accountIds, data.category, res);
      default:
        return res.status(400).json({ error: 'Invalid action' });
    }
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}

async function bulkDelete(accountIds: string[], res: NextApiResponse) {
  try {
    const result = await prisma.threadsProfile.deleteMany({
      where: {
        id: {
          in: accountIds
        }
      }
    });

    return res.status(200).json({
      message: `${result.count} accounts deleted successfully`,
      deletedCount: result.count
    });
  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Database error' });
  }
}

async function bulkUpdateStatus(accountIds: string[], status: ProfileStatus, res: NextApiResponse) {
  if (!status || !['PUBLISHED', 'HIDDEN', 'DRAFT'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  try {
    const result = await prisma.threadsProfile.updateMany({
      where: {
        id: {
          in: accountIds
        }
      },
      data: {
        status: status as ProfileStatus
      }
    });

    return res.status(200).json({
      message: `${result.count} accounts updated successfully`,
      updatedCount: result.count
    });
  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Database error' });
  }
}

async function bulkUpdatePriority(accountIds: string[], priority: boolean, res: NextApiResponse) {
  if (typeof priority !== 'boolean') {
    return res.status(400).json({ error: 'Invalid priority value' });
  }

  // boolean値を適切な文字列値に変換
  const priorityValue = priority ? 'high' : 'normal';

  try {
    const result = await prisma.threadsProfile.updateMany({
      where: {
        id: {
          in: accountIds
        }
      },
      data: {
        priority: priorityValue
      }
    });

    return res.status(200).json({
      message: `${result.count} accounts updated successfully`,
      updatedCount: result.count
    });
  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Database error' });
  }
}

async function bulkUpdateCategory(accountIds: string[], category: string, res: NextApiResponse) {
  if (!category) {
    return res.status(400).json({ error: 'Category is required' });
  }

  try {
    const result = await prisma.threadsProfile.updateMany({
      where: {
        id: {
          in: accountIds
        }
      },
      data: {
        category
      }
    });

    return res.status(200).json({
      message: `${result.count} accounts updated successfully`,
      updatedCount: result.count
    });
  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Database error' });
  }
}