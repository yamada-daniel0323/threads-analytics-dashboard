import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const { id } = req.query;
  const keywordId = parseInt(id as string);

  if (isNaN(keywordId)) {
    return res.status(400).json({
      success: false,
      error: '無効なキーワードIDです'
    });
  }

  try {
    // キーワードの存在確認
    const keyword = await prisma.keyword.findUnique({
      where: { id: keywordId }
    });

    if (!keyword) {
      return res.status(404).json({
        success: false,
        error: 'キーワードが見つかりません'
      });
    }

    if (!keyword.isActive) {
      return res.status(400).json({
        success: false,
        error: 'このキーワードは無効化されています'
      });
    }

    // キーワードのステータスを「スクレイピング中」に更新
    await prisma.keyword.update({
      where: { id: keywordId },
      data: {
        status: 'scraping',
        lastExecution: new Date()
      }
    });

    // 実際のスクレイピング処理をここで実行
    // 現在はモックデータを返す
    const mockResults = await simulateScraping(keyword.keyword);

    // 結果をデータベースに保存
    if (mockResults.length > 0) {
      await prisma.post.createMany({
        data: mockResults.map(result => ({
          keywordId: keywordId,
          url: result.url,
          title: result.title,
          content: result.content,
          author: result.author,
          publishedAt: result.publishedAt,
          platform: result.platform,
          metadata: result.metadata
        }))
      });

      // キーワードの統計を更新
      await prisma.keyword.update({
        where: { id: keywordId },
        data: {
          status: 'waiting',
          recentCount: mockResults.length,
          totalCount: keyword.totalCount + mockResults.length
        }
      });
    } else {
      // 結果がない場合
      await prisma.keyword.update({
        where: { id: keywordId },
        data: {
          status: 'waiting',
          recentCount: 0
        }
      });
    }

    res.status(200).json({
      success: true,
      data: {
        message: 'スクレイピングが完了しました',
        resultsCount: mockResults.length,
        keyword: keyword.keyword
      }
    });

  } catch (error) {
    console.error('Keyword execution error:', error);
    
    // エラー時はステータスを待機中に戻す
    try {
      await prisma.keyword.update({
        where: { id: keywordId },
        data: { status: 'waiting' }
      });
    } catch (updateError) {
      console.error('Failed to update keyword status after error:', updateError);
    }

    res.status(500).json({
      success: false,
      error: 'スクレイピング実行中にエラーが発生しました'
    });
  } finally {
    await prisma.$disconnect();
  }
}

// スクレイピングのシミュレーション関数
async function simulateScraping(keyword: string) {
  // 実際のスクレイピングロジックをここに実装
  // 現在はモックデータを返す
  
  // ランダムで0-5件の結果を生成
  const resultCount = Math.floor(Math.random() * 6);
  const results = [];

  for (let i = 0; i < resultCount; i++) {
    results.push({
      url: `https://example.com/thread/${Date.now()}-${i}`,
      title: `${keyword}に関するスレッド ${i + 1}`,
      content: `これは${keyword}についての投稿内容です。サンプルテキストです。`,
      author: `user${i + 1}`,
      publishedAt: new Date(Date.now() - Math.random() * 86400000), // 過去24時間以内
      platform: 'threads',
      metadata: {
        likes: Math.floor(Math.random() * 100),
        replies: Math.floor(Math.random() * 50),
        shares: Math.floor(Math.random() * 20)
      }
    });
  }

  // スクレイピング処理の遅延をシミュレート
  await new Promise(resolve => setTimeout(resolve, 2000));

  return results;
}