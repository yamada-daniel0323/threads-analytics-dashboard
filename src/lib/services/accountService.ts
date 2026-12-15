export interface Account {
  id: string;
  username: string;
  displayName?: string;
  url: string;
  avatar?: string;
  bio?: string;
  followers: string;
  following: string;
  recentPosts: number;
  avgLikes: number;
  engagementRate: number;
  hasQuoteTweets: boolean;
  hasReplies: boolean;
  category?: string;
  status: 'PUBLISHED' | 'HIDDEN' | 'DRAFT';
  priority: boolean;
  lastPostDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountsResponse {
  accounts: Account[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  metrics: {
    totalAccounts: number;
    publishedAccounts: number;
    priorityAccounts: number;
    recentAccounts: number;
  };
}

export interface AccountFilters {
  search?: string;
  status?: string;
  category?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateAccountData {
  username: string;
  displayName?: string;
  url: string;
  avatar?: string;
  bio?: string;
  followers?: number;
  following?: number;
  category?: string;
  status?: 'PUBLISHED' | 'HIDDEN' | 'DRAFT';
  priority?: boolean;
  engagementRate?: number;
}

export interface UpdateAccountData extends Partial<CreateAccountData> {
  lastPostDate?: string;
}

export interface BulkActionData {
  action: 'delete' | 'updateStatus' | 'updatePriority' | 'updateCategory';
  accountIds: string[];
  data?: {
    status?: 'PUBLISHED' | 'HIDDEN' | 'DRAFT';
    priority?: boolean;
    category?: string;
  };
}

class AccountService {
  private baseUrl = '/api/admin/accounts';

  async getAccounts(filters: AccountFilters = {}): Promise<AccountsResponse> {
    const params = new URLSearchParams();
    
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value.toString());
      }
    });

    const response = await fetch(`${this.baseUrl}?${params.toString()}`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch accounts: ${response.statusText}`);
    }

    return response.json();
  }

  async getAccount(id: string): Promise<Account> {
    const response = await fetch(`${this.baseUrl}/${id}`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch account: ${response.statusText}`);
    }

    return response.json();
  }

  async createAccount(data: CreateAccountData): Promise<Account> {
    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `Failed to create account: ${response.statusText}`);
    }

    return response.json();
  }

  async updateAccount(id: string, data: UpdateAccountData): Promise<Account> {
    const response = await fetch(`${this.baseUrl}/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `Failed to update account: ${response.statusText}`);
    }

    return response.json();
  }

  async deleteAccount(id: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/${id}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `Failed to delete account: ${response.statusText}`);
    }
  }

  async bulkAction(data: BulkActionData): Promise<{ message: string; count: number }> {
    const response = await fetch(`${this.baseUrl}/bulk`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `Failed to perform bulk action: ${response.statusText}`);
    }

    const result = await response.json();
    return {
      message: result.message,
      count: result.deletedCount || result.updatedCount || 0
    };
  }
}

export const accountService = new AccountService();