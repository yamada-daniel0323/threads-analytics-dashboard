import { Session } from 'next-auth';

/**
 * セッションが期限切れかどうかを確認する
 * @param session NextAuthのセッションオブジェクト
 * @returns 期限切れの場合true、有効な場合false
 */
export function isSessionExpired(session: Session | null): boolean {
  if (!session || !session.expires) {
    return true;
  }

  const now = new Date();
  const expiryDate = new Date(session.expires);
  
  return now >= expiryDate;
}

/**
 * セッションの残り時間を分単位で取得する
 * @param session NextAuthのセッションオブジェクト
 * @returns 残り時間（分）、期限切れまたは無効な場合は0
 */
export function getSessionRemainingMinutes(session: Session | null): number {
  if (!session || !session.expires) {
    return 0;
  }

  const now = new Date();
  const expiryDate = new Date(session.expires);
  const diffMs = expiryDate.getTime() - now.getTime();
  
  if (diffMs <= 0) {
    return 0;
  }

  return Math.floor(diffMs / (1000 * 60));
}

/**
 * セッションの期限切れまでの時間が指定した分数以下かどうかを確認する
 * @param session NextAuthのセッションオブジェクト
 * @param warningMinutes 警告を出す残り時間（分）
 * @returns 警告時間以下の場合true
 */
export function isSessionNearExpiry(session: Session | null, warningMinutes: number = 60): boolean {
  const remainingMinutes = getSessionRemainingMinutes(session);
  return remainingMinutes > 0 && remainingMinutes <= warningMinutes;
}