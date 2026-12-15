import { NextApiRequest, NextApiResponse } from 'next';

interface CollectionHistoryItem {
  id: string;
  jobId: string;
  keywordId: number;
  keyword: string;
  status: 'completed' | 'failed' | 'stopped';
  startTime: string;
  endTime: string;
  duration: number; // 秒
  accountsCollected: number;
  errorMessage?: string;
  executionType: 'scheduled' | 'manual' | 'immediate';
  priority: 'high' | 'normal' | 'low';
}

interface CollectionHistoryResponse {
  success: boolean;
  data?: {
    items: CollectionHistoryItem[];
    pagination: {
      currentPage: number;
      totalPages: number;
      totalItems: number;
      itemsPerPage: number;
    };
    summary: {
      totalExecutions: number;
      successfulExecutions: number;
      failedExecutions: number;
      totalAccountsCollected: number;
      avgExecutionTime: number;
      successRate: number;
    };
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CollectionHistoryResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Only GET method is allowed'
    });
  }

  try {
    // TODO: 認証チェック（管理者権限の確認）
    // const user = await verifyAdminToken(req);
    // if (!user || user.role !== 'admin') {
    //   return res.status(401).json({
    //     success: false,
    //     error: 'Admin access required'
    //   });
    // }

    // クエリパラメータの取得
    const {
      page = '1',
      limit = '20',
      keywordId,
      status,
      startDate,
      endDate,
      sortBy = 'startTime',
      sortOrder = 'desc'
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const offset = (pageNum - 1) * limitNum;

    // TODO: データベースから実際の履歴データを取得
    // const history = await getCollectionHistory({
    //   offset,
    //   limit: limitNum,
    //   keywordId,
    //   status,
    //   startDate,
    //   endDate,
    //   sortBy,
    //   sortOrder
    // });

    // ダミーデータ（実際の実装では、データベースから取得）
    const mockHistoryItems: CollectionHistoryItem[] = [
      {
        id: 'hist_001',
        jobId: 'job_1758708098_abc123',
        keywordId: 1,
        keyword: 'React開発',
        status: 'completed',
        startTime: '2024-01-15T14:30:00Z',
        endTime: '2024-01-15T14:38:30Z',
        duration: 510,
        accountsCollected: 45,
        executionType: 'scheduled',
        priority: 'normal'
      },
      {
        id: 'hist_002',
        jobId: 'job_1758708000_def456',
        keywordId: 2,
        keyword: 'Next.js',
        status: 'completed',
        startTime: '2024-01-15T12:00:00Z',
        endTime: '2024-01-15T12:15:00Z',
        duration: 900,
        accountsCollected: 23,
        executionType: 'manual',
        priority: 'high'
      },
      {
        id: 'hist_003',
        jobId: 'job_1758707900_ghi789',
        keywordId: 3,
        keyword: 'TypeScript',
        status: 'failed',
        startTime: '2024-01-15T11:45:00Z',
        endTime: '2024-01-15T11:50:00Z',
        duration: 300,
        accountsCollected: 5,
        errorMessage: 'Network timeout error',
        executionType: 'scheduled',
        priority: 'normal'
      },
      {
        id: 'hist_004',
        jobId: 'job_1758707800_jkl012',
        keywordId: 4,
        keyword: 'Tailwind CSS',
        status: 'completed',
        startTime: '2024-01-15T10:15:00Z',
        endTime: '2024-01-15T10:30:00Z',
        duration: 900,
        accountsCollected: 34,
        executionType: 'immediate',
        priority: 'high'
      },
      {
        id: 'hist_005',
        jobId: 'job_1758707700_mno345',
        keywordId: 1,
        keyword: 'React開発',
        status: 'completed',
        startTime: '2024-01-14T18:45:00Z',
        endTime: '2024-01-14T18:52:15Z',
        duration: 435,
        accountsCollected: 38,
        executionType: 'scheduled',
        priority: 'normal'
      },
      {
        id: 'hist_006',
        jobId: 'job_1758707600_pqr678',
        keywordId: 5,
        keyword: 'Vue.js',
        status: 'stopped',
        startTime: '2024-01-14T16:30:00Z',
        endTime: '2024-01-14T16:35:00Z',
        duration: 300,
        accountsCollected: 12,
        executionType: 'manual',
        priority: 'low'
      }
    ];

    // フィルタリング
    let filteredItems = mockHistoryItems;

    if (keywordId) {
      filteredItems = filteredItems.filter(item => 
        item.keywordId === parseInt(keywordId as string)
      );
    }

    if (status) {
      filteredItems = filteredItems.filter(item => item.status === status);
    }

    if (startDate) {
      filteredItems = filteredItems.filter(item => 
        new Date(item.startTime) >= new Date(startDate as string)
      );
    }

    if (endDate) {
      filteredItems = filteredItems.filter(item => 
        new Date(item.startTime) <= new Date(endDate as string)
      );
    }

    // ソート
    filteredItems.sort((a, b) => {
      const aValue = a[sortBy as keyof CollectionHistoryItem];
      const bValue = b[sortBy as keyof CollectionHistoryItem];
      
      // undefined値のチェック
      if (aValue === undefined && bValue === undefined) return 0;
      if (aValue === undefined) return 1;
      if (bValue === undefined) return -1;
      
      if (sortOrder === 'desc') {
        return aValue > bValue ? -1 : 1;
      } else {
        return aValue < bValue ? -1 : 1;
      }
    });

    // ページネーション
    const totalItems = filteredItems.length;
    const totalPages = Math.ceil(totalItems / limitNum);
    const paginatedItems = filteredItems.slice(offset, offset + limitNum);

    // サマリー計算
    const totalExecutions = filteredItems.length;
    const successfulExecutions = filteredItems.filter(item => item.status === 'completed').length;
    const failedExecutions = filteredItems.filter(item => item.status === 'failed').length;
    const totalAccountsCollected = filteredItems.reduce((sum, item) => sum + item.accountsCollected, 0);
    const avgExecutionTime = filteredItems.reduce((sum, item) => sum + item.duration, 0) / totalExecutions;
    const successRate = (successfulExecutions / totalExecutions) * 100;

    return res.status(200).json({
      success: true,
      data: {
        items: paginatedItems,
        pagination: {
          currentPage: pageNum,
          totalPages,
          totalItems,
          itemsPerPage: limitNum
        },
        summary: {
          totalExecutions,
          successfulExecutions,
          failedExecutions,
          totalAccountsCollected,
          avgExecutionTime: Math.round(avgExecutionTime),
          successRate: Math.round(successRate * 100) / 100
        }
      }
    });

  } catch (error) {
    console.error('Error getting collection history:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}