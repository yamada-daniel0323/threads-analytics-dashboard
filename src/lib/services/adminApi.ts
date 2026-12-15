// 管理者ダッシュボード用APIクライアント

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

interface Keyword {
  id: number;
  keyword: string;
  isActive: boolean;
  status: 'waiting' | 'running';
  lastExecution?: string;
  recentCount: number;
  totalCount: number;
  schedule: 'daily' | 'weekly' | 'monthly' | 'manual';
  priority: 'high' | 'normal' | 'low';
  createdAt: string;
  updatedAt: string;
}

interface CollectionStats {
  overview: {
    totalAccountsCollected: number;
    totalJobsExecuted: number;
    successfulJobs: number;
    failedJobs: number;
    activeKeywords: number;
    todayNewAccounts: number;
    runningJobs: number;
    avgCollectionTime: number;
    successRate: number;
  };
  dailyStats: Array<{
    date: string;
    newAccounts: number;
    totalCollections: number;
    successfulJobs: number;
    failedJobs: number;
  }>;
  keywordStats: Array<{
    keywordId: number;
    keyword: string;
    totalCollections: number;
    recentCollections: number;
    successRate: number;
    avgAccountsPerRun: number;
    lastExecution: string;
  }>;
}

interface CollectionHistoryItem {
  id: string;
  jobId: string;
  keywordId: number;
  keyword: string;
  status: 'completed' | 'failed' | 'stopped';
  startTime: string;
  endTime: string;
  duration: number;
  accountsCollected: number;
  errorMessage?: string;
  executionType: 'scheduled' | 'manual' | 'immediate';
  priority: 'high' | 'normal' | 'low';
}

interface CollectionHistoryDetail extends CollectionHistoryItem {
  collectedProfiles: Array<{
    id: string;
    username: string;
    url: string;
    followers: string;
    recentPosts: number;
    avgLikes: number;
    hasQuoteTweets: boolean;
    hasReplies: boolean;
    category?: string;
    createdAt: string;
  }>;
}

interface CollectionHistory {
  items: CollectionHistoryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
    totalAccountsCollected: number;
    avgExecutionTime: number;
    successRate: number;
  };
}

// 追加: アカウント一括インポート用の型
type ImportMode = 'manual' | 'csv';

export interface ImportAccountsResult {
  created: number;
  duplicates: number;
  requested: number;
  createdUsernames: string[];
  createdAccountIds?: string[];
  duplicateUsernames: string[];
}

export async function importAccounts(options: {
  mode: ImportMode;
  usernames?: string[];
  items?: Array<{ username: string; displayName?: string; category?: string; status?: 'PUBLISHED' | 'HIDDEN' | 'DRAFT'; priority?: 'high' | 'normal' | 'low' }>;
  defaultStatus?: 'PUBLISHED' | 'HIDDEN' | 'DRAFT';
  defaultPriority?: 'high' | 'normal' | 'low';
  defaultCategory?: string;
}): Promise<ApiResponse<ImportAccountsResult>> {
  const response = await fetch('/api/admin/accounts/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });

  const result = await response.json();
  return result as ApiResponse<ImportAccountsResult>;
}

interface JobStatus {
  jobId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  keywordId?: number;
  keyword?: string;
  startTime?: string;
  endTime?: string;
  progress?: number;
  collectedCount?: number;
  errorMessage?: string;
}

interface CollectionStatusData {
  totalJobs: number;
  runningJobs: number;
  completedJobs: number;
  failedJobs: number;
  jobs: JobStatus[];
  systemStatus: 'idle' | 'busy' | 'error';
  lastUpdate: string;
}

// APIクライアント関数

// 統計情報取得
export const getCollectionStats = async (period: string = '7d'): Promise<CollectionStats> => {
  const response = await fetch(`/api/admin/collection/stats?period=${period}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch stats: ${response.statusText}`);
  }

  const result: ApiResponse<CollectionStats> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to fetch stats');
  }

  return result.data;
};

// 収集履歴詳細取得
export const getCollectionHistoryDetail = async (id: string): Promise<CollectionHistoryDetail> => {
  const response = await fetch(`/api/admin/collection-history/${id}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch collection history detail: ${response.statusText}`);
  }

  const result: ApiResponse<CollectionHistoryDetail> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to fetch collection history detail');
  }

  return result.data;
};

// 収集履歴の投稿データ取得
export const getCollectionHistoryPosts = async (
  historyId: string,
  params?: {
    page?: number;
    limit?: number;
  }
): Promise<{
  items: Array<{
    id: string;
    url: string;
    title: string | null;
    content: string;
    author: string;
    publishedAt: string;
    platform: string;
    metadata: any;
    createdAt: string;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> => {
  const searchParams = new URLSearchParams();
  
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, value.toString());
      }
    });
  }

  const response = await fetch(`/api/admin/collection-history/${historyId}/posts?${searchParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch collection history posts: ${response.statusText}`);
  }

  const result: ApiResponse<{
    items: Array<{
      id: string;
      url: string;
      title: string | null;
      content: string;
      author: string;
      publishedAt: string;
      platform: string;
      metadata: any;
      createdAt: string;
    }>;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to fetch collection history posts');
  }

  return result.data;
};

// キーワード一覧取得
export const getKeywords = async (params?: {
  page?: number;
  limit?: number;
  status?: string;
  isActive?: boolean;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}): Promise<{ keywords: Keyword[]; pagination: any }> => {
  const searchParams = new URLSearchParams();
  
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, value.toString());
      }
    });
  }

  const response = await fetch(`/api/admin/keywords?${searchParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch keywords: ${response.statusText}`);
  }

  const result: ApiResponse<{ keywords: Keyword[]; pagination: any }> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to fetch keywords');
  }

  return result.data;
};

// キーワード作成
export const createKeyword = async (keywordData: {
  keyword: string;
  schedule?: 'daily' | 'weekly' | 'monthly' | 'manual';
  priority?: 'high' | 'normal' | 'low';
  isActive?: boolean;
}): Promise<Keyword> => {
  const response = await fetch('/api/admin/keywords', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(keywordData),
  });

  if (!response.ok) {
    throw new Error(`Failed to create keyword: ${response.statusText}`);
  }

  const result: ApiResponse<{ keyword: Keyword }> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to create keyword');
  }

  return result.data.keyword;
};

// キーワード更新
export const updateKeyword = async (id: number, updateData: {
  keyword?: string;
  isActive?: boolean;
  schedule?: 'daily' | 'weekly' | 'monthly' | 'manual';
  priority?: 'high' | 'normal' | 'low';
}): Promise<Keyword> => {
  const response = await fetch(`/api/admin/keywords/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(updateData),
  });

  if (!response.ok) {
    throw new Error(`Failed to update keyword: ${response.statusText}`);
  }

  const result: ApiResponse<{ keyword: Keyword }> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to update keyword');
  }

  return result.data.keyword;
};

// キーワード削除
export const deleteKeyword = async (id: number): Promise<void> => {
  const response = await fetch(`/api/admin/keywords/${id}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to delete keyword: ${response.statusText}`);
  }

  const result: ApiResponse<any> = await response.json();
  
  if (!result.success) {
    throw new Error(result.error || 'Failed to delete keyword');
  }
};

// データ収集開始
export const startCollection = async (data: {
  keywordIds?: number[];
  scheduleType?: 'immediate' | 'scheduled';
}): Promise<{ jobId: string; startedKeywords: number[] }> => {
  const response = await fetch('/api/admin/collection/start', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Failed to start collection: ${response.statusText}`);
  }

  const result = await response.json();
  
  if (!result.success) {
    throw new Error(result.error || 'Failed to start collection');
  }

  return {
    jobId: result.jobId,
    startedKeywords: result.startedKeywords
  };
};

// データ収集停止
export const stopCollection = async (data: {
  jobId?: string;
  keywordIds?: number[];
  stopAll?: boolean;
}): Promise<{ stoppedJobs?: string[]; stoppedKeywords?: number[] }> => {
  const response = await fetch('/api/admin/collection/stop', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Failed to stop collection: ${response.statusText}`);
  }

  const result = await response.json();
  
  if (!result.success) {
    throw new Error(result.error || 'Failed to stop collection');
  }

  return {
    stoppedJobs: result.stoppedJobs,
    stoppedKeywords: result.stoppedKeywords
  };
};

// キーワード即時実行（スクレイピングAPI連携）
export const executeKeyword = async (keywordId: number, priority: 'high' | 'normal' | 'low' = 'normal'): Promise<{
  jobId: string;
  estimatedDuration: number;
  profileCount?: number;
}> => {
  // まずキーワード情報を取得
  const keywordsResponse = await fetch(`/api/admin/keywords?id=${keywordId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!keywordsResponse.ok) {
    throw new Error(`Failed to fetch keyword: ${keywordsResponse.statusText}`);
  }

  const keywordsResult = await keywordsResponse.json();
  if (!keywordsResult.success || !keywordsResult.data?.keywords?.[0]) {
    throw new Error('キーワードが見つかりません');
  }

  const keyword = keywordsResult.data.keywords[0];

  // スクレイピングAPIを実行
  const response = await fetch('/api/admin/scraping/execute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ 
      keywordId: keywordId,
      keyword: keyword.keyword,
      priority 
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to execute scraping: ${response.statusText}`);
  }

  const result = await response.json();
  
  if (!result.success) {
    throw new Error(result.error || 'スクレイピングの実行に失敗しました');
  }

  return {
    jobId: `scraping-${keywordId}-${Date.now()}`, // 一意のジョブIDを生成
    estimatedDuration: 600, // 10分の推定時間
    profileCount: result.profileCount || 0
  };
};

// データ収集状態確認
export const getCollectionStatus = async (params?: {
  jobId?: string;
  keywordId?: number;
  status?: string;
}): Promise<CollectionStatusData> => {
  const searchParams = new URLSearchParams();
  
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, value.toString());
      }
    });
  }

  const response = await fetch(`/api/admin/collection/status?${searchParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch collection status: ${response.statusText}`);
  }

  const result: ApiResponse<CollectionStatusData> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to fetch collection status');
  }

  return result.data;
};

// 収集履歴取得
export const getCollectionHistory = async (params?: {
  page?: number;
  limit?: number;
  keywordId?: number;
  status?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}): Promise<CollectionHistory> => {
  const searchParams = new URLSearchParams();
  
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, value.toString());
      }
    });
  }

  const response = await fetch(`/api/admin/collection-history?${searchParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch collection history: ${response.statusText}`);
  }

  const result: ApiResponse<CollectionHistory> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to fetch collection history');
  }

  return result.data;
};

// 収集履歴作成
export const createCollectionHistory = async (historyData: {
  jobId?: string;
  keywordId?: number;
  keyword: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  duration?: number;
  accountsCollected?: number;
  errorMessage?: string;
  executionType?: 'scheduled' | 'manual' | 'immediate';
  priority?: 'high' | 'normal' | 'low';
}): Promise<CollectionHistoryItem> => {
  const response = await fetch('/api/admin/collection-history', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(historyData),
  });

  if (!response.ok) {
    throw new Error(`Failed to create collection history: ${response.statusText}`);
  }

  const result: ApiResponse<{ history: CollectionHistoryItem }> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to create collection history');
  }

  return result.data.history;
};

// CSV一括インポート
export const importKeywordsFromCSV = async (file: File): Promise<{
  total: number;
  success: number;
  failed: number;
  errors: Array<{ row: number; keyword: string; error: string }>;
}> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch('/api/admin/csv/import', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Failed to import CSV: ${response.statusText}`);
  }

  const result = await response.json();
  
  if (!result.success) {
    throw new Error(result.error || 'Failed to import CSV');
  }

  return result.data.result;
};

// CSVテンプレートダウンロード
export const downloadCSVTemplate = async (): Promise<void> => {
  const response = await fetch('/api/admin/csv/template', {
    method: 'GET',
  });

  if (!response.ok) {
    throw new Error(`Failed to download template: ${response.statusText}`);
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'keywords_template.csv';
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
};

// スクレイピング状態監視
export const getScrapingStatus = async (params: {
  jobId?: string;
  keywordId?: number;
}): Promise<{
  jobStatus: any;
  keyword: any;
}> => {
  const searchParams = new URLSearchParams();
  
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) {
      searchParams.append(key, value.toString());
    }
  });

  const response = await fetch(`/api/admin/scraping/status?${searchParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch scraping status: ${response.statusText}`);
  }

  const result: ApiResponse<{
    jobStatus: any;
    keyword: any;
  }> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to fetch scraping status');
  }

  return result.data;
};

// スクレイピングジョブ停止
export const stopScrapingJob = async (params: {
  jobId?: string;
  keywordId?: number;
}): Promise<{
  jobId: string;
  result: any;
}> => {
  const response = await fetch('/api/admin/scraping/stop', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(`Failed to stop scraping job: ${response.statusText}`);
  }

  const result: ApiResponse<{
    jobId: string;
    result: any;
  }> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error || 'Failed to stop scraping job');
  }

  return result.data;
};

// 新しいAPIエンドポイント用の関数

// キーワードの個別更新（PATCH /api/keywords/:id）
export const updateKeywordById = async (id: number, updateData: {
  keyword?: string;
  isActive?: boolean;
  schedule?: 'daily' | 'weekly' | 'monthly' | 'manual';
  priority?: 'high' | 'normal' | 'low';
  status?: 'waiting' | 'running';
}): Promise<Keyword> => {
  const response = await fetch(`/api/admin/keywords/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(updateData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  const data: ApiResponse<{ keyword: Keyword }> = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'キーワードの更新に失敗しました');
  }

  return data.data!.keyword;
};

// キーワードの即座実行（POST /api/keywords/:id/run）
export const runKeywordNow = async (id: number, options?: { source?: string }): Promise<{
  message: string;
  keywordId: number;
  status: string;
}> => {
  const response = await fetch(`/api/admin/keywords/${id}/run`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ source: options?.source })
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  const data: ApiResponse<{
    message: string;
    keywordId: number;
    status: string;
  }> = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'キーワードの実行に失敗しました');
  }

  return data.data!;
};

// CSVインポートしたアカウントのスクレイピング実行
export const runCSVAccountsScraping = async (params?: {
  selectedAccounts?: string[];
  maxProfiles?: number;
  timeout?: number;
}): Promise<{
  message: string;
  accountsCount: number;
  jobResult: any;
}> => {
  const response = await fetch('/api/admin/scraping/csv-accounts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params || {}),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  const data: ApiResponse<{
    message: string;
    accountsCount: number;
    jobResult: any;
  }> = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'CSVアカウントのスクレイピングに失敗しました');
  }

  return data.data!;
};

// キーワードの実行停止（DELETE /api/keywords/:id/run）
export const stopKeywordRun = async (id: number): Promise<{
  message: string;
  keywordId: number;
  status: string;
}> => {
  const response = await fetch(`/api/admin/keywords/${id}/run`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  const data: ApiResponse<{
    message: string;
    keywordId: number;
    status: string;
  }> = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'キーワードの停止に失敗しました');
  }

  return data.data!;
};

// キーワードの削除（DELETE /api/keywords/:id）
export const deleteKeywordById = async (id: number): Promise<{
  message: string;
}> => {
  const response = await fetch(`/api/admin/keywords/${id}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  const data: ApiResponse<{
    message: string;
  }> = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'キーワードの削除に失敗しました');
  }

  return data.data!;
};