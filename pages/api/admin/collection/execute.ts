import { NextApiRequest, NextApiResponse } from 'next';

interface ExecuteRequest {
  keywordId: number;
  priority?: 'high' | 'normal' | 'low';
}

interface ExecuteResponse {
  success: boolean;
  message: string;
  jobId?: string;
  keywordId?: number;
  estimatedDuration?: number;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ExecuteResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      message: 'Method not allowed',
      error: 'Only POST method is allowed'
    });
  }

  try {
    const { keywordId, priority = 'normal' }: ExecuteRequest = req.body;

    // TODO: 認証チェック（管理者権限の確認）
    // const user = await verifyAdminToken(req);
    // if (!user || user.role !== 'admin') {
    //   return res.status(401).json({
    //     success: false,
    //     message: 'Unauthorized',
    //     error: 'Admin access required'
    //   });
    // }

    // バリデーション
    if (!keywordId || typeof keywordId !== 'number') {
      return res.status(400).json({
        success: false,
        message: 'Bad request',
        error: 'Valid keywordId is required'
      });
    }

    // TODO: キーワードの存在確認
    // const keyword = await getKeywordById(keywordId);
    // if (!keyword) {
    //   return res.status(404).json({
    //     success: false,
    //     message: 'Keyword not found',
    //     error: `Keyword with ID ${keywordId} does not exist`
    //   });
    // }

    // TODO: 既に実行中かチェック
    // const isRunning = await isKeywordRunning(keywordId);
    // if (isRunning) {
    //   return res.status(409).json({
    //     success: false,
    //     message: 'Keyword already running',
    //     error: `Keyword ${keywordId} is already being processed`
    //   });
    // }

    // ジョブIDの生成
    const jobId = `execute_${keywordId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // 実行時間の推定（優先度に基づく）
    const estimatedDuration = priority === 'high' ? 300 : priority === 'normal' ? 600 : 900; // 秒

    console.log(`Executing immediate collection for keyword ${keywordId} with priority ${priority}`);

    // TODO: 実際のスクレイピング処理を開始
    // await startImmediateCollection({
    //   keywordId,
    //   jobId,
    //   priority
    // });

    // TODO: データベースでキーワードの状態を更新
    // await updateKeywordStatus([keywordId], 'running');

    // TODO: ジョブをキューに追加
    // await addJobToQueue({
    //   jobId,
    //   keywordId,
    //   type: 'immediate',
    //   priority,
    //   startTime: new Date().toISOString()
    // });

    return res.status(200).json({
      success: true,
      message: `Immediate execution started for keyword ${keywordId}`,
      jobId,
      keywordId,
      estimatedDuration
    });

  } catch (error) {
    console.error('Error executing immediate collection:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}