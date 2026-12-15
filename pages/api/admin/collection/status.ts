import { NextApiRequest, NextApiResponse } from 'next';

interface JobStatus {
  jobId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'stopped';
  keywordId?: number;
  keyword?: string;
  startTime: string;
  endTime?: string;
  progress?: number;
  collectedCount?: number;
  errorMessage?: string;
}

interface CollectionStatusResponse {
  success: boolean;
  data?: {
    totalJobs: number;
    runningJobs: number;
    completedJobs: number;
    failedJobs: number;
    jobs: JobStatus[];
    systemStatus: 'idle' | 'busy' | 'error';
    lastUpdate: string;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CollectionStatusResponse>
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
    const { jobId, keywordId, status } = req.query;

    // TODO: データベースから実際のジョブ状態を取得
    // const jobs = await getJobStatuses({ jobId, keywordId, status });
    
    // ダミーデータ（実際の実装では、データベースやジョブキューから取得）
    const mockJobs: JobStatus[] = [
      {
        jobId: 'job_1758708098_abc123',
        status: 'running',
        keywordId: 1,
        keyword: 'React開発',
        startTime: '2024-01-15T14:30:00Z',
        progress: 65,
        collectedCount: 45
      },
      {
        jobId: 'job_1758708000_def456',
        status: 'completed',
        keywordId: 2,
        keyword: 'Next.js',
        startTime: '2024-01-15T12:00:00Z',
        endTime: '2024-01-15T12:15:00Z',
        progress: 100,
        collectedCount: 23
      },
      {
        jobId: 'job_1758707900_ghi789',
        status: 'failed',
        keywordId: 3,
        keyword: 'TypeScript',
        startTime: '2024-01-15T11:45:00Z',
        endTime: '2024-01-15T11:50:00Z',
        progress: 30,
        collectedCount: 5,
        errorMessage: 'Network timeout error'
      },
      {
        jobId: 'job_1758707800_jkl012',
        status: 'pending',
        keywordId: 4,
        keyword: 'Tailwind CSS',
        startTime: '2024-01-15T15:00:00Z'
      }
    ];

    // フィルタリング
    let filteredJobs = mockJobs;
    
    if (jobId) {
      filteredJobs = filteredJobs.filter(job => job.jobId === jobId);
    }
    
    if (keywordId) {
      filteredJobs = filteredJobs.filter(job => job.keywordId === parseInt(keywordId as string));
    }
    
    if (status) {
      filteredJobs = filteredJobs.filter(job => job.status === status);
    }

    // 統計情報の計算
    const totalJobs = filteredJobs.length;
    const runningJobs = filteredJobs.filter(job => job.status === 'running').length;
    const completedJobs = filteredJobs.filter(job => job.status === 'completed').length;
    const failedJobs = filteredJobs.filter(job => job.status === 'failed').length;

    // システム状態の判定
    let systemStatus: 'idle' | 'busy' | 'error' = 'idle';
    if (runningJobs > 0) {
      systemStatus = 'busy';
    } else if (failedJobs > 0 && completedJobs === 0) {
      systemStatus = 'error';
    }

    return res.status(200).json({
      success: true,
      data: {
        totalJobs,
        runningJobs,
        completedJobs,
        failedJobs,
        jobs: filteredJobs,
        systemStatus,
        lastUpdate: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting collection status:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}