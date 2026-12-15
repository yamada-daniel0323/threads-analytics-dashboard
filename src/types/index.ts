// ユーザー関連の型定義
export interface User {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN';
  name?: string;
}

// 認証コンテキストの型定義
export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loading?: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  checkAuth: () => void;
}

// ダッシュボード関連の型定義
export interface NewUser {
  name: string;
  status: '有料' | 'お試し' | '無料';
  time: string;
}

export interface RecentJob {
  name: string;
  time: string;
  count: number;
  status: 'success' | 'running' | 'failed';
}

export interface Category {
  name: string;
  count: number;
  percentage: number;
}

export interface MenuItem {
  id: string;
  name: string;
  icon: React.ReactNode;
}

export interface QuickAction {
  icon: React.ReactNode;
  title: string;
  onClick: () => void;
}

// API関連の型定義
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface ProfileData {
  id: string;
  username: string;
  followers: number;
  following: number;
  posts: number;
  category: string;
}

export interface StatsData {
  totalProfiles: number;
  totalCategories: number;
  lastUpdated: string;
  categories: Category[];
}

// アカウント管理関連の型定義
export interface Account {
  id: string;
  name: string;
  username: string;
  bio?: string;
  email: string;
  category: string;
  followers: number;
  following: number;
  er: number;
  lastPostAt: string;
  status: 'published' | 'hidden';
  priority: 'low' | 'normal' | 'high';
  featured: boolean;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountsSummary {
  totalAccounts: number;
  published: number;
  featured: number;
  newLast30Days: number;
}

export interface AccountsResponse {
  accounts: Account[];
  summary: AccountsSummary;
  categories: string[];
  statuses: string[];
  total: number;
  page: number;
  limit: number;
}