// 日付フォーマット関数
export const formatDate = (date: Date | string): string => {
  const d = new Date(date);
  return d.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

// 相対時間表示
export const formatRelativeTime = (date: Date | string): string => {
  const now = new Date();
  const target = new Date(date);
  const diffInMs = now.getTime() - target.getTime();
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);

  if (diffInMinutes < 1) {
    return 'たった今';
  } else if (diffInMinutes < 60) {
    return `${diffInMinutes}分前`;
  } else if (diffInHours < 24) {
    return `${diffInHours}時間前`;
  } else if (diffInDays < 7) {
    return `${diffInDays}日前`;
  } else {
    return formatDate(date);
  }
};

// 数値フォーマット（カンマ区切り）
export const formatNumber = (num: number): string => {
  return num.toLocaleString('ja-JP');
};

// パーセンテージフォーマット
export const formatPercentage = (value: number, total: number): number => {
  if (total === 0) return 0;
  return Math.round((value / total) * 100);
};

// 文字列の切り詰め
export const truncateString = (str: string, maxLength: number): string => {
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength) + '...';
};

// HTMLタグからテキストを抽出する関数
export const extractTextFromHtml = (html: string): string => {
  if (!html) return '';
  
  // HTMLタグを除去してテキストのみを抽出
  return html
    .replace(/<[^>]*>/g, '') // HTMLタグを削除
    .replace(/&nbsp;/g, ' ') // &nbsp;を空白に変換
    .replace(/&amp;/g, '&') // &amp;を&に変換
    .replace(/&lt;/g, '<') // &lt;を<に変換
    .replace(/&gt;/g, '>') // &gt;を>に変換
    .replace(/&quot;/g, '"') // &quot;を"に変換
    .replace(/&#39;/g, "'") // &#39;を'に変換
    .trim();
};

// 投稿文から不要な要素を除去する関数
export const cleanPostContent = (content: string): string => {
  if (!content) return content;
  
  // まずHTMLタグがある場合はテキストのみを抽出
  let cleaned = content;
  if (content.includes('<') && content.includes('>')) {
    cleaned = extractTextFromHtml(content);
  }
  
  // 不要なテキストパターンを削除
  cleaned = cleaned
    // ユーザー名 + 日付 + More パターンを削除（例: yukibloomlife10/17/25More）
    .replace(/[a-zA-Z0-9_\.]+\d{1,2}\/\d{1,2}\/\d{2,4}More/gi, '')
    // アカウント名 + More パターンを削除（例: chiruchiruchiico3dMore）
    .replace(/[a-zA-Z0-9_\.]+More/gi, '')
    // ユーザー名 + 数字 + d + More パターンを削除（例: kelvin84134dMore）
    .replace(/[a-zA-Z0-9_\.]+\d+d?More/gi, '')
    // Pin iconPinned + ユーザー名 + 日付 + More パターンを削除
    .replace(/Pin iconPinned[a-zA-Z0-9_\.]+\d{1,2}\/\d{1,2}\/\d{2,4}More/gi, '')
    // Edited + More パターンを削除
    .replace(/EditedMore/gi, '')
    // TranslateLike + 数字 + Comment + 数字 + Repost + 数字 + Share + 数字 パターンを削除
    .replace(/TranslateLike\d+Comment\d*Repost\d*Share\d*/gi, '')
    // TranslateLike + 数字 + CommentRepostShare パターンを削除
    .replace(/TranslateLike\d+CommentRepostShare/gi, '')
    // Like + 数字 + Comment + 数字 + Repost + 数字 + Share + 数字 パターンを削除
    .replace(/Like\d+Comment\d*Repost\d*Share\d*/gi, '')
    // Like + 数字 + CommentRepostShare パターンを削除
    .replace(/Like\d+CommentRepostShare/gi, '')
    // 単独のTranslate, Like, Comment, Repost, Share, More パターンを削除
    .replace(/\b(Translate|Like|Comment|Repost|Share|More)\b/gi, ' ')
    // 数字のみのLike + 数字パターンを削除
    .replace(/\bLike\d+\b/gi, '')
    // 行末のLike + 数字パターンを削除
    .replace(/\bLike\d+$/gi, '')
    // 行頭のLike + 数字パターンを削除
    .replace(/^\bLike\d+\b/gi, '')
    // 動画エラーメッセージのパターンを削除
    .replace(/TranslateSorry, we're having trouble playing this video\.Learn/gi, '')
    .replace(/Sorry, we're having trouble playing this video\.Learn more/gi, '')
    .replace(/Sorry, we're having trouble playing this video\.Learn/gi, '')
    // 連続する空白を単一の空白に変換（改行は保持）
    .replace(/[ \t]+/g, ' ')
    // 先頭と末尾の空白を削除
    .trim();
  
  return cleaned;
};

// クラス名の結合
export const classNames = (...classes: (string | undefined | null | false)[]): string => {
  return classes.filter(Boolean).join(' ');
};

// ローカルストレージの安全な操作
export const storage = {
  get: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // エラーを無視
    }
  },
  remove: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch {
      // エラーを無視
    }
  },
};

// デバウンス関数
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

// スリープ関数
export const sleep = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

// エラーメッセージの正規化
export const normalizeError = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'Unknown error occurred';
};