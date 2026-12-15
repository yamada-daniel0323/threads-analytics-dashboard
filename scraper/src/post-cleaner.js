/**
 * 投稿文クリーニング機能
 * HTMLタグや不要な要素を除去して本文のみを抽出
 */

/**
 * HTMLタグからテキストを抽出する関数
 * @param {string} html - HTMLテキスト
 * @returns {string} プレーンテキスト
 */
export function extractTextFromHtml(html) {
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
}

/**
 * 投稿文から不要な要素を除去する関数
 * @param {string} content - 投稿文
 * @returns {string} クリーニングされた投稿文
 */
export function cleanPostContent(content) {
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
}