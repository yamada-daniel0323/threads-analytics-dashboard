import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import { runScrapingJob } from '../../../../../lib/scraper-service.js';

export const runtime = 'nodejs';

const prisma = new PrismaClient();

// POST - CSV一括インポート（username形式）
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'ファイルが選択されていません' },
        { status: 400 }
      );
    }

    const text = await file.text();
    // 元のCSVファイル名を保持
    const originalFileName = (file as any)?.name || 'batch_upload.csv';

    // CSVをパース（ヘッダーにusernameがある前提）
    let records: Array<{ username?: string }> = [];
    try {
      records = parse(text, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        trim: true
      });
    } catch (e) {
      // シンプルなフォールバック（1列CSV）
      const lines = text.split('\n').filter(line => line.trim() !== '');
      const header = (lines[0] || '').replace(/^\uFEFF/, '').trim().toLowerCase();
      const dataLines = header.includes('username') ? lines.slice(1) : lines;
      records = dataLines.map(line => ({ username: line.split(',')[0]?.replace(/"/g, '').trim() }));
    }

    if (!records || records.length === 0) {
      return NextResponse.json(
        { success: false, error: 'CSVファイルが空、または正しく解析できませんでした' },
        { status: 400 }
      );
    }

    let success = 0;
    let failed = 0;
    const errors: Array<{ row: number; username: string; error: string }> = [];

    // スクレイピング対象ユーザー名の収集（正規化 + 重複排除）
    const usernamesToScrape = Array.from(new Set(
      records
        .map(r => (r.username || '').trim())
        .filter(u => !!u)
        .map(u => u.replace(/^@/, ''))
    ));

    // 行番号算出のため、ヘッダーの有無を判定
    const lines = text.split('\n').filter(line => line.trim() !== '');
    const hasHeader = (lines[0] || '').toLowerCase().includes('username');

    for (let i = 0; i < records.length; i++) {
      const raw = records[i];
      let username = (raw.username || '').trim();

      const rowNumber = hasHeader ? i + 2 : i + 1;

      if (!username) {
        failed++;
        errors.push({ row: rowNumber, username: '', error: 'usernameが空です' });
        continue;
      }

      // 先頭の@を除去し、正規化
      username = username.replace(/^@/, '');

      // URL生成
      const url = `https://www.threads.net/@${username}`;

      try {
        // 既存確認
        const exists = await prisma.threadsProfile.findUnique({ where: { username } });
        if (exists) {
          failed++;
          errors.push({ row: rowNumber, username, error: '既に存在するユーザー名です' });
          continue;
        }

        await prisma.threadsProfile.create({
          data: {
            username,
            url
          }
        });
        success++;
      } catch (error: any) {
        failed++;
        const message = typeof error?.message === 'string' ? error.message : '登録に失敗しました';
        errors.push({ row: rowNumber, username, error: message });
      }
    }

    const total = success + failed;
    // バックグラウンドでスクレイピングを起動（CSVのアカウントを直接スクレイピング）
    // 応答は待たずに返し、スクレイピングは非同期で実行
    try {
      if (usernamesToScrape.length > 0) {
        const startUrls = usernamesToScrape.map(u => `https://www.threads.net/@${u}`);
        // IIFEでバックグラウンド実行（応答をブロックしない）
        (async () => {
          try {
            // キーワードフィールドに元のCSVファイル名を渡して履歴に反映
            await runScrapingJob(originalFileName, {
              startUrls,
              maxProfiles: startUrls.length,
              timeout: 15 * 60 * 1000 // 最大15分
            });
          } catch (scrapeErr: any) {
            console.error('CSVインポート後スクレイピングに失敗:', scrapeErr?.message || scrapeErr);
          }
        })();
      }
    } catch (bgErr: any) {
      console.error('スクレイピングの起動に失敗:', bgErr?.message || bgErr);
    }

    return NextResponse.json({ success, failed, total, errors });
  } catch (error) {
    console.error('CSVインポートエラー:', error);
    return NextResponse.json(
      { success: false, error: 'CSVインポートに失敗しました' },
      { status: 500 }
    );
  } finally {
    await prisma.$disconnect();
  }
}