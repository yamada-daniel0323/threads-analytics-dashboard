import React from 'react';

interface PostContentProps {
  content: string;
  className?: string;
  showHashtagCount?: boolean;
  showThreadsStyle?: boolean;
  authorName?: string;
}

// ハッシュタグパターンを検出する関数
const detectHashtags = (text: string) => {
  // 中国語、日本語、英語、数字を含むハッシュタグパターン
  const hashtagRegex = /([#＃])([a-zA-Z0-9\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff_]+)/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = hashtagRegex.exec(text)) !== null) {
    // ハッシュタグ前のテキスト
    if (match.index > lastIndex) {
      parts.push({
        type: 'text',
        content: text.slice(lastIndex, match.index),
        key: `text-${lastIndex}`
      });
    }

    // ハッシュタグ
    parts.push({
      type: 'hashtag',
      content: match[0],
      key: `hashtag-${match.index}`
    });

    lastIndex = match.index + match[0].length;
  }

  // 残りのテキスト
  if (lastIndex < text.length) {
    parts.push({
      type: 'text',
      content: text.slice(lastIndex),
      key: `text-${lastIndex}`
    });
  }

  return parts;
};

const PostContent: React.FC<PostContentProps> = ({ 
  content, 
  className = '', 
  showHashtagCount = false, 
  showThreadsStyle = false,
  authorName = ''
}) => {
  if (!content) return null;

  const parts = detectHashtags(content);
  const hashtagCount = parts.filter(part => part.type === 'hashtag').length;
  const hashtags = parts.filter(part => part.type === 'hashtag').map(part => part.content);

  if (showThreadsStyle && authorName) {
    return (
      <div className={`post-content ${className}`}>
        {/* Threads形式のハッシュタグ表示 */}
        {hashtags.length > 0 && (
          <div className="mb-3 pb-2 border-b border-gray-100">
            {hashtags.map((hashtag, index) => (
              <div key={`threads-${index}`} className="flex items-center text-sm text-gray-600 mb-1">
                <span className="font-medium text-gray-800">{authorName}</span>
                <span className="mx-1 text-gray-400">＞</span>
                <span className="text-blue-600 hover:text-blue-800 cursor-pointer font-medium">
                  {hashtag}
                </span>
              </div>
            ))}
          </div>
        )}
        
        {/* 投稿内容 */}
        <div className="space-y-1">
          {parts.map((part) => {
            if (part.type === 'hashtag') {
              // Threads形式の場合はハッシュタグを通常テキストとして表示
              return (
                <span key={part.key} className="whitespace-pre-wrap">
                  {part.content}
                </span>
              );
            } else {
              return (
                <span key={part.key} className="whitespace-pre-wrap">
                  {part.content}
                </span>
              );
            }
          })}
        </div>
      </div>
    );
  }

  // 従来の表示形式
  return (
    <div className={`post-content ${className}`}>
      {/* ハッシュタグ数の表示 */}
      {showHashtagCount && hashtagCount > 0 && (
        <div className="flex items-center mb-2">
          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-sm">
            <span className="mr-1">#</span>
            {hashtagCount}個のハッシュタグ
          </span>
        </div>
      )}
      
      {/* 投稿内容 */}
      <div className="space-y-1">
        {parts.map((part) => {
          if (part.type === 'hashtag') {
            return (
              <span
                key={part.key}
                className="inline-block bg-gradient-to-r from-blue-500 to-purple-600 text-white px-3 py-1 rounded-full text-sm font-semibold mr-2 mb-1 shadow-sm hover:shadow-md transition-shadow duration-200 border-2 border-transparent hover:border-blue-300"
              >
                {part.content}
              </span>
            );
          } else {
            return (
              <span key={part.key} className="whitespace-pre-wrap">
                {part.content}
              </span>
            );
          }
        })}
      </div>
    </div>
  );
};

export default PostContent;