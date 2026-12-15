// API エンドポイント
export const API_ENDPOINTS = {
  LOGIN: '/api/auth/login',
  LOGOUT: '/api/auth/logout',
  REGISTER: '/api/auth/register',
  PROFILE: '/api/user/profile',
  USERS: '/api/admin/users',
  JOBS: '/api/admin/jobs',
  ANALYTICS: '/api/admin/analytics',
} as const;

// ルート定数
export const ROUTES = {
  HOME: '/',
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  ADMIN: '/admin',
  USER: '/user',
  PROFILE: '/profile',
} as const;

// ユーザーロール
export const USER_ROLES = {
  ADMIN: 'ADMIN',
  USER: 'USER',
} as const;

// ローカルストレージキー
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  USER_DATA: 'user_data',
  THEME: 'theme',
} as const;

// デフォルト設定
export const DEFAULT_CONFIG = {
  PAGINATION_LIMIT: 10,
  REQUEST_TIMEOUT: 30000,
  RETRY_ATTEMPTS: 3,
} as const;

// ステータス定数
export const JOB_STATUS = {
  PENDING: 'pending',
  RUNNING: 'running',
  SUCCESS: 'success',
  FAILED: 'failed',
} as const;

export const USER_STATUS = {
  FREE: '無料',
  TRIAL: 'お試し',
  PAID: '有料',
} as const;