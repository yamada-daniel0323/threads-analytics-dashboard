import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// POST - CSV一括インポート
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'ファイルが選択されていません' },
        { status: 400 }
      );
    }

    // CSVファイルの内容を読み取り
    const text = await file.text();
    const lines = text.split('\n').filter(line => line.trim() !== '');
    
    if (lines.length === 0) {
      return NextResponse.json(
        { success: false, error: 'CSVファイルが空です' },
        { status: 400 }
      );
    }

    // ヘッダー行をスキップ（最初の行がヘッダーの場合）
    const dataLines = lines.slice(1);
    const keywords: string[] = [];
    const errors: string[] = [];

    // 各行を処理
    for (let i = 0; i < dataLines.length; i++) {
      const line = dataLines[i].trim();
      if (line === '') continue;

      // CSVの最初のカラムをキーワードとして取得
      const columns = line.split(',');
      const keyword = columns[0]?.trim().replace(/"/g, '');

      if (!keyword) {
        errors.push(`行 ${i + 2}: キーワードが空です`);
        continue;
      }

      keywords.push(keyword);
    }

    if (keywords.length === 0) {
      return NextResponse.json(
        { success: false, error: '有効なキーワードが見つかりませんでした' },
        { status: 400 }
      );
    }

    // データベースに一括挿入
    const insertPromises = keywords.map(async (keyword) => {
      try {
        return await prisma.keyword.create({
          data: {
            keyword,
            description: `CSV一括インポートで追加: ${new Date().toLocaleDateString()}`
          }
        });
      } catch (error: any) {
        if (error.code === 'P2002') {
          errors.push(`キーワード "${keyword}" は既に存在します`);
          return null;
        }
        throw error;
      }
    });

    const results = await Promise.all(insertPromises);
    const successCount = results.filter(result => result !== null).length;

    return NextResponse.json({
      success: true,
      data: {
        totalProcessed: keywords.length,
        successCount,
        errorCount: errors.length,
        errors: errors.slice(0, 10), // 最初の10個のエラーのみ表示
        message: `${successCount}個のキーワードを正常にインポートしました`
      }
    });
  } catch (error) {
    console.error('CSV import error:', error);
    return NextResponse.json(
      { success: false, error: 'CSVインポートに失敗しました' },
      { status: 500 }
    );
  }
}