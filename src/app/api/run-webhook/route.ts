/**
 * Apify Webhook受信API
 * 
 * ApifyのScheduled Scraperタスクから送信されるWebhookを受信し、
 * データベースの更新と履歴の記録を行います。
 * 
 * POST /api/run-webhook
 * 
 * リクエストボディ:
 * {
 *   keywordId: number,
 *   keyword: string,
 *   status: 'COMPLETED' | 'FAILED',
 *   profileCount: number,
 *   errorMessage?: string,
 *   executionType: 'scheduled',
 *   timestamp: string
 * }
 */

import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Webhook認証用のシークレット
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'your-webhook-secret';

interface WebhookPayload {
  keywordId: number;
  keyword: string;
  status: 'COMPLETED' | 'FAILED';
  profileCount: number;
  errorMessage?: string;
  executionType: 'scheduled';
  timestamp: string;
}

/**
 * 履歴レコードを作成
 */
async function createCollectionHistory(payload: WebhookPayload) {
  const startTime = new Date(payload.timestamp);
  const endTime = new Date(); // 現在時刻を終了時刻とする

  try {
    const historyRecord = await prisma.collectionHistory.create({
      data: {
        keywordId: payload.keywordId,
        keyword: payload.keyword,
        status: payload.status,
        startTime,
        endTime,
        accountsCollected: payload.profileCount,
        errorMessage: payload.errorMessage || null,
        executionType: payload.executionType,
        priority: 'normal',
        duration: Math.round((endTime.getTime() - startTime.getTime()) / 1000), // 秒単位
      },
    });

    console.log(`Collection history created: ${historyRecord.id}`);
    return historyRecord;
  } catch (error) {
    console.error('Failed to create collection history:', error);
    throw error;
  }
}

/**
 * キーワードの状態を更新
 */
async function updateKeywordStatus(payload: WebhookPayload) {
  try {
    const updateData: any = {
      lastExecution: new Date(payload.timestamp),
    };

    if (payload.status === 'COMPLETED') {
      updateData.status = 'completed';
      updateData.recentCount = payload.profileCount;
      updateData.totalCount = {
        increment: payload.profileCount,
      };
    } else {
      updateData.status = 'failed';
    }

    const updatedKeyword = await prisma.keyword.update({
      where: { id: payload.keywordId },
      data: updateData,
    });

    console.log(`Keyword updated: ${updatedKeyword.id} - ${updatedKeyword.keyword}`);
    return updatedKeyword;
  } catch (error) {
    console.error('Failed to update keyword:', error);
    throw error;
  }
}

/**
 * リクエストの認証を確認
 */
function authenticateRequest(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return false;
  }

  const token = authHeader.replace('Bearer ', '');
  return token === WEBHOOK_SECRET;
}

/**
 * リクエストボディの検証
 */
function validatePayload(body: any): body is WebhookPayload {
  return (
    typeof body === 'object' &&
    typeof body.keywordId === 'number' &&
    typeof body.keyword === 'string' &&
    (body.status === 'COMPLETED' || body.status === 'FAILED') &&
    typeof body.profileCount === 'number' &&
    body.executionType === 'scheduled' &&
    typeof body.timestamp === 'string'
  );
}

export async function POST(request: NextRequest) {
  try {
    // 認証チェック
    if (!authenticateRequest(request)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // リクエストボディの解析
    const body = await request.json();

    // ペイロードの検証
    if (!validatePayload(body)) {
      return NextResponse.json(
        { success: false, error: 'Invalid payload format' },
        { status: 400 }
      );
    }

    const payload: WebhookPayload = body;

    console.log(`Webhook received for keyword: ${payload.keyword} (ID: ${payload.keywordId})`);
    console.log(`Status: ${payload.status}, Profile Count: ${payload.profileCount}`);

    // キーワードの存在確認
    const existingKeyword = await prisma.keyword.findUnique({
      where: { id: payload.keywordId },
    });

    if (!existingKeyword) {
      return NextResponse.json(
        { success: false, error: 'Keyword not found' },
        { status: 404 }
      );
    }

    // データベース更新を並行実行
    const [historyRecord, updatedKeyword] = await Promise.all([
      createCollectionHistory(payload),
      updateKeywordStatus(payload),
    ]);

    // 成功レスポンス
    return NextResponse.json({
      success: true,
      data: {
        historyId: historyRecord.id,
        keywordId: updatedKeyword.id,
        status: payload.status,
        profileCount: payload.profileCount,
        timestamp: payload.timestamp,
      },
    });

  } catch (error) {
    console.error('Webhook processing error:', error);

    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    // Prismaクライアントの切断
    await prisma.$disconnect();
  }
}

// GET メソッドでのヘルスチェック
export async function GET() {
  return NextResponse.json({
    success: true,
    message: 'Webhook endpoint is active',
    timestamp: new Date().toISOString(),
  });
}