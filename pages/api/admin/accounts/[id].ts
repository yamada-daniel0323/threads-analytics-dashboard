import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient, ProfileStatus } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  
  // リクエストログを追加
  console.log(`[API REQUEST] ${req.method} /api/admin/accounts/${id}`);
  console.log(`[API REQUEST] Body:`, req.body);
  console.log(`[API REQUEST] Headers:`, req.headers['content-type']);

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'Invalid account ID' });
  }

  try {
    switch (req.method) {
      case 'GET':
        return await getAccount(id, res);
      case 'PUT':
      case 'PATCH':
        return await updateAccount(id, req, res);
      case 'DELETE':
        return await deleteAccount(id, res);
      default:
        res.setHeader('Allow', ['GET', 'PUT', 'PATCH', 'DELETE']);
        return res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}

async function getAccount(id: string, res: NextApiResponse) {
  try {
    const accountRaw = await prisma.threadsProfile.findUnique({
      where: { id }
    });

    if (!accountRaw) {
      return res.status(404).json({ error: 'Account not found' });
    }

    // BigIntを文字列に変換
    const account = {
      ...accountRaw,
      followers: accountRaw.followers ? accountRaw.followers.toString() : '0',
      following: accountRaw.following ? accountRaw.following.toString() : '0',
    };

    // bioから企業情報を抽出する関数
    const extractInfoFromBio = (bio: string | null) => {
      if (!bio) return {};
      
      const info: any = {};
      
      // 創業年の抽出（例：「2020年設立」「創業2020年」など）
      const yearMatch = bio.match(/(?:設立|創業|開始).*?(\d{4})年?|(\d{4})年.*?(?:設立|創業|開始)/);
      if (yearMatch) {
        info.foundingYear = `${yearMatch[1] || yearMatch[2]}年`;
      }
      
      // 所在地の抽出（例：「東京都」「大阪府」「神奈川県」など）
      const locationMatch = bio.match(/(東京都|大阪府|神奈川県|愛知県|福岡県|北海道|京都府|兵庫県|埼玉県|千葉県|茨城県|栃木県|群馬県|山梨県|長野県|新潟県|富山県|石川県|福井県|岐阜県|静岡県|三重県|滋賀県|奈良県|和歌山県|鳥取県|島根県|岡山県|広島県|山口県|徳島県|香川県|愛媛県|高知県|佐賀県|長崎県|熊本県|大分県|宮崎県|鹿児島県|沖縄県)/);
      if (locationMatch) {
        info.location = locationMatch[1];
      }
      
      // 業種の抽出（例：「IT」「テクノロジー」「マーケティング」など + 暗号資産関連）
      const industryMatch = bio.match(/(IT|テクノロジー|マーケティング|コンサルティング|デザイン|エンジニアリング|AI|DX|SaaS|スタートアップ|ベンチャー|EC|メディア|広告|金融|不動産|教育|医療|製造業|小売|飲食|旅行|エンターテイメント|ビットコイン|暗号資産|仮想通貨|ブロックチェーン|DeFi|Web3|NFT)/i);
      if (industryMatch) {
        info.industry = industryMatch[1];
      }
      
      // チーム人数の抽出（例：「10名」「50人」「100人規模」など）
      const teamMatch = bio.match(/(\d+)(?:-(\d+))?(?:名|人)(?:規模|体制)?/);
      if (teamMatch) {
        if (teamMatch[2]) {
          info.teamSize = `${teamMatch[1]}-${teamMatch[2]}名`;
        } else {
          const num = parseInt(teamMatch[1]);
          if (num < 10) {
            info.teamSize = '1-10名';
          } else if (num < 50) {
            info.teamSize = '10-50名';
          } else if (num < 100) {
            info.teamSize = '50-100名';
          } else {
            info.teamSize = '100名以上';
          }
        }
      }
      
      return info;
    };

    // bioから情報を抽出
    const extractedInfo = extractInfoFromBio(account.bio);

    // UIで必要な追加データを生成
    // 業種の抽出元（bio優先、なければカテゴリ）
    const industrySource = extractedInfo.industry ? 'bio' : (account.category ? 'category' : null);

    const enhancedAccount = {
      ...account,
      // 企業情報（bioから抽出、なければnull）
      foundingYear: extractedInfo.foundingYear || null,
      location: extractedInfo.location || null,
      industry: extractedInfo.industry || account.category || null,
      industrySource: industrySource,
      teamSize: extractedInfo.teamSize || null,
      
      // タグ情報（データベースから取得、なければ空配列）
      tags: account.tags || [],
      
      // データ収集情報
      dataSource: 'Threads API',
      firstDataCollection: account.createdAt,
      lastUpdate: account.updatedAt,
      
      // エンゲージメント統計（既存データを活用）
      engagementRate: account.engagementRate || 0,
      avgLikes: account.avgLikes || 0,
      avgReplies: Math.round((account.avgLikes || 0) * 0.1), // いいね数の10%と仮定
      
      // featured状態（priorityフィールドから変換）
      featured: account.priority === "high",
    };

    return res.status(200).json(enhancedAccount);
  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Database error' });
  }
}

async function updateAccount(id: string, req: NextApiRequest, res: NextApiResponse) {
  const {
    username,
    displayName,
    url,
    avatar,
    bio,
    followers,
    following,
    category,
    status,
    priority,
    featured,
    engagementRate,
    lastPostDate
  } = req.body;

  try {
    // アカウントの存在確認
    const existingAccount = await prisma.threadsProfile.findUnique({
      where: { id }
    });

    if (!existingAccount) {
      return res.status(404).json({ error: 'Account not found' });
    }

    // 更新データの準備
    const updateData: any = {};
    
    if (username !== undefined) updateData.username = username;
    if (displayName !== undefined) updateData.displayName = displayName;
    if (url !== undefined) updateData.url = url;
    if (avatar !== undefined) updateData.avatar = avatar;
    if (bio !== undefined) updateData.bio = bio;
    if (followers !== undefined) updateData.followers = BigInt(followers);
    if (following !== undefined) updateData.following = BigInt(following);
    if (category !== undefined) updateData.category = category;
    if (status !== undefined) updateData.status = status as ProfileStatus;
    
    // priorityとfeaturedの処理を統合（featuredが優先）
    if (featured !== undefined) {
      updateData.priority = featured ? "high" : "normal";
      console.log(`[DEBUG] Featured toggle: ${featured} -> priority: ${updateData.priority} for account ${id}`);
    } else if (priority !== undefined) {
      // featuredが指定されていない場合のみpriorityを直接設定
      updateData.priority = priority;
      console.log(`[DEBUG] Priority direct set: ${priority} for account ${id}`);
    }
    
    if (engagementRate !== undefined) updateData.engagementRate = parseFloat(engagementRate);
    if (lastPostDate !== undefined) updateData.lastPostDate = new Date(lastPostDate);

    console.log(`[DEBUG] Updating account ${id} with data:`, updateData);
    
    // データベース更新を再試行機能付きで実行
    let updatedAccountRaw;
    let retryCount = 0;
    const maxRetries = 3;
    
    while (retryCount < maxRetries) {
      try {
        updatedAccountRaw = await prisma.threadsProfile.update({
          where: { id },
          data: updateData
        });
        break; // 成功したらループを抜ける
      } catch (updateError: any) {
        retryCount++;
        console.error(`[DEBUG] Database update attempt ${retryCount} failed:`, updateError instanceof Error ? updateError.message : String(updateError));
        
        if (retryCount >= maxRetries) {
          throw updateError; // 最大試行回数に達したらエラーを投げる
        }
        
        // 短時間待機してから再試行
        await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
      }
    }

    if (!updatedAccountRaw) {
      throw new Error('Failed to update account after retries');
    }

    console.log(`[DEBUG] Database update result for account ${id}:`, {
      id: updatedAccountRaw.id,
      username: updatedAccountRaw.username,
      priority: updatedAccountRaw.priority,
      updatedAt: updatedAccountRaw.updatedAt
    });

    // BigIntを文字列に変換
    const updatedAccount = {
      ...updatedAccountRaw,
      followers: updatedAccountRaw.followers ? updatedAccountRaw.followers.toString() : '0',
      following: updatedAccountRaw.following ? updatedAccountRaw.following.toString() : '0',
      featured: updatedAccountRaw.priority === "high", // featured状態を追加
    };

    return res.status(200).json(updatedAccount);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Username already exists' });
    }
    
    console.error('Database error:', error);
    
    // エラーの種類に応じて適切なレスポンスを返す
    if (error instanceof Error && error.message && error.message.includes('Response from the Engine was empty')) {
      return res.status(503).json({ 
        error: 'データベース接続エラーが発生しました。しばらく待ってから再試行してください。',
        code: 'DATABASE_CONNECTION_ERROR'
      });
    }
    
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'アカウントが見つかりません' });
    }
    
    return res.status(500).json({ 
      error: 'データベースエラーが発生しました',
      code: 'DATABASE_ERROR',
      details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
    });
  }
}

async function deleteAccount(id: string, res: NextApiResponse) {
  try {
    // アカウントの存在確認
    const existingAccount = await prisma.threadsProfile.findUnique({
      where: { id }
    });

    if (!existingAccount) {
      return res.status(404).json({ error: 'Account not found' });
    }

    await prisma.threadsProfile.delete({
      where: { id }
    });

    return res.status(200).json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Database error' });
  }
}