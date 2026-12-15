const { PrismaClient } = require('@prisma/client');
const https = require('https');
const http = require('http');

const prisma = new PrismaClient();

async function testAvatarUrls() {
  try {
    console.log('アバター画像URLのテストを開始します...\n');
    
    // データベースから最新の5つのプロファイルを取得
    const profiles = await prisma.threadsProfile.findMany({
      where: {
        avatar: {
          not: null
        }
      },
      select: {
        username: true,
        displayName: true,
        avatar: true
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 5
    });

    console.log(`${profiles.length}個のアバター画像URLを確認します:\n`);

    for (const profile of profiles) {
      console.log(`ユーザー: ${profile.username}`);
      console.log(`表示名: ${profile.displayName}`);
      console.log(`アバターURL: ${profile.avatar}`);
      
      // URLの形式をチェック
      if (profile.avatar) {
        const isValidUrl = profile.avatar.startsWith('http://') || profile.avatar.startsWith('https://');
        console.log(`URL形式: ${isValidUrl ? '有効' : '無効'}`);
        
        if (isValidUrl) {
          // 画像URLにアクセスしてレスポンスを確認
          await testImageUrl(profile.avatar);
        }
      }
      console.log('---');
    }

  } catch (error) {
    console.error('エラーが発生しました:', error);
  } finally {
    await prisma.$disconnect();
  }
}

function testImageUrl(url) {
  return new Promise((resolve) => {
    const client = url.startsWith('https://') ? https : http;
    
    const req = client.get(url, (res) => {
      console.log(`HTTPステータス: ${res.statusCode}`);
      console.log(`Content-Type: ${res.headers['content-type']}`);
      
      if (res.statusCode === 200 && res.headers['content-type']?.startsWith('image/')) {
        console.log('✅ 画像は正常にアクセス可能です');
      } else {
        console.log('❌ 画像にアクセスできません');
      }
      resolve();
    });

    req.on('error', (error) => {
      console.log(`❌ ネットワークエラー: ${error.message}`);
      resolve();
    });

    req.setTimeout(5000, () => {
      console.log('❌ タイムアウト');
      req.destroy();
      resolve();
    });
  });
}

testAvatarUrls();