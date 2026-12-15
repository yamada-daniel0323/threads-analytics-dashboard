import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { url } = req.query;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'URL parameter is required' });
  }

  // Instagram/Meta CDN URLのみを許可
  if (!url.includes('cdninstagram.com') && !url.includes('fbcdn.net')) {
    return res.status(400).json({ error: 'Invalid URL domain' });
  }

  try {
    // 外部画像を取得
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'image/*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      },
      // 10秒のタイムアウト
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      console.error(`Failed to fetch avatar: ${response.status} ${response.statusText}`);
      return res.status(404).json({ error: 'Image not found' });
    }

    const contentType = response.headers.get('content-type');
    
    // 画像タイプの確認
    if (!contentType || !contentType.startsWith('image/')) {
      return res.status(400).json({ error: 'Invalid content type' });
    }

    // 画像データを取得
    const imageBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(imageBuffer);

    // キャッシュヘッダーを設定
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600'); // 1時間キャッシュ
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    
    // 画像データを返す
    res.status(200).send(buffer);

  } catch (error) {
    console.error('Avatar proxy error:', error);
    
    if (error instanceof Error && error.name === 'TimeoutError') {
      return res.status(408).json({ error: 'Request timeout' });
    }
    
    return res.status(500).json({ error: 'Internal server error' });
  }
}