import { cleanPostContent, extractTextFromHtml } from './src/post-cleaner.js';

// HTMLタグ抽出のテストケース
const htmlTestCases = [
  {
    name: 'HTMLタグ付きの投稿文',
    input: '<span>過去に15年ほどネットワークビジネスやってたんですが、そんな経験を活かせる副業ありますかね？😳</span>',
    expected: '過去に15年ほどネットワークビジネスやってたんですが、そんな経験を活かせる副業ありますかね？😳'
  },
  {
    name: '複数のHTMLタグ',
    input: '<div><p>これは<strong>テスト</strong>投稿です。</p></div>',
    expected: 'これはテスト投稿です。'
  },
  {
    name: 'HTMLエンティティ',
    input: '<span>テスト&amp;投稿&nbsp;です。</span>',
    expected: 'テスト&投稿 です。'
  }
];

// 既存のテストケース
const testCases = [
  {
    name: 'ユーザー提供の例',
    input: 'chiruchiruchiico3dMore過去に15年ほどネットワークビジネスやってたんですが、そんな経験を活かせる副業ありますかね？😳Like1CommentRepostShare',
    expected: '過去に15年ほどネットワークビジネスやってたんですが、そんな経験を活かせる副業ありますかね？😳'
  },
  // 新しい動画エラーメッセージパターン
  {
    name: '新しい動画エラーメッセージパターン',
    input: 'TranslateSorry, we\'re having trouble playing this video.Learn',
    expected: ''
  },
  // 動画エラーメッセージと本文の組み合わせ
  {
    name: '動画エラーメッセージと本文の組み合わせ',
    input: '素晴らしい投稿ですね！TranslateSorry, we\'re having trouble playing this video.Learn',
    expected: '素晴らしい投稿ですね！'
  },
  {
    name: 'HTMLタグ付きユーザー例',
    input: '<span>過去に15年ほどネットワークビジネスやってたんですが、そんな経験を活かせる副業ありますかね？😳</span>',
    expected: '過去に15年ほどネットワークビジネスやってたんですが、そんな経験を活かせる副業ありますかね？😳'
  },
  {
    name: '基本的なアカウント名 + More パターン',
    input: 'testaccountMoreこれはテスト投稿です。',
    expected: 'これはテスト投稿です。'
  },
  {
    name: 'Like + Comment + Repost + Share パターン',
    input: 'これはテスト投稿です。Like5Comment2Repost1Share',
    expected: 'これはテスト投稿です。'
  },
  {
    name: 'TranslateLike + CommentRepostShare パターン',
    input: 'これはテスト投稿です。TranslateLike10CommentRepostShare',
    expected: 'これはテスト投稿です。'
  },
  {
    name: 'ユーザー名 + 日付 + More パターン',
    input: 'yukibloomlife10/17/25Moreこれはテスト投稿です。',
    expected: 'これはテスト投稿です。'
  }
];

// HTMLタグ抽出テスト実行
console.log('HTMLタグ抽出機能のテスト開始\n');

htmlTestCases.forEach((testCase, index) => {
  const result = extractTextFromHtml(testCase.input);
  const passed = result === testCase.expected;
  
  console.log(`HTMLテスト ${index + 1}: ${testCase.name}`);
  console.log(`入力: "${testCase.input}"`);
  console.log(`期待値: "${testCase.expected}"`);
  console.log(`結果: "${result}"`);
  console.log(`結果: ${passed ? '✅ 成功' : '❌ 失敗'}`);
  console.log('---');
});

// 投稿文クリーニングテスト実行
console.log('\n投稿文クリーニング機能のテスト開始\n');

testCases.forEach((testCase, index) => {
  const result = cleanPostContent(testCase.input);
  const passed = result === testCase.expected;
  
  console.log(`テスト ${index + 1}: ${testCase.name}`);
  console.log(`入力: "${testCase.input}"`);
  console.log(`期待値: "${testCase.expected}"`);
  console.log(`結果: "${result}"`);
  console.log(`結果: ${passed ? '✅ 成功' : '❌ 失敗'}`);
  console.log('---');
});

console.log('テスト完了');