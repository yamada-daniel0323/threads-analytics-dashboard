# Apify Scheduler + Webhook構成への移行ガイド

このドキュメントでは、Node.js常駐型スケジューラーからApify Scheduler + Webhook構成への移行手順を説明します。

## 📋 概要

### 移行前（Node.js常駐型）
- `scripts/scheduler.ts`がsetTimeoutを使用してメモリ上でスケジューリング
- サーバレス環境（Vercel等）では不安定
- プロセス停止時にスケジュールが失われる

### 移行後（Apify Scheduler + Webhook）
- Apify Schedulerがクラウド上でcron式によるスケジューリング
- Next.jsはWebhook受信APIのみ提供
- サーバレス環境でも安定稼働

## 🚀 セットアップ手順

### 1. 環境変数の設定

`.env.local`ファイルに以下を追加：

```bash
# Webhook認証用のシークレット
WEBHOOK_SECRET=your-strong-webhook-secret-here

# Next.jsアプリケーションのベースURL
NEXTJS_BASE_URL=https://your-app.vercel.app

# Apify関連
APIFY_TOKEN=your-apify-token-here
```

### 2. Apify Taskの作成

1. Apifyコンソールにログイン
2. 新しいActorを作成
3. `apify/scheduled-scraper/`フォルダの内容をアップロード
4. 入力設定：
   - `nextjsBaseUrl`: Next.jsアプリのURL
   - `webhookSecret`: 環境変数と同じ値

### 3. Apify Schedulerの設定

1. Apifyコンソールでスケジューラーを作成
2. cron式を設定（例：`0 13 * * *` = 毎日13:00）
3. 作成したActorを選択
4. 入力パラメータを設定

### 4. 既存スケジューラーの停止

```bash
# 実行中のスケジューラーを停止
# ターミナルでCtrl+Cまたはプロセス終了
```

## 📁 作成されたファイル

### Apify Task関連
- `apify/scheduled-scraper/src/main.js` - メインのApify Taskコード
- `apify/scheduled-scraper/package.json` - 依存関係
- `apify/scheduled-scraper/actor.json` - Actor設定
- `apify/scheduled-scraper/Dockerfile` - Docker設定

### Next.js API関連
- `src/app/api/run-webhook/route.ts` - Webhook受信API
- `src/app/api/run-scraper/route.ts` - 手動実行API

### ユーティリティ
- `src/lib/utils/prisma-operations.ts` - Prisma操作関数
- `scripts/scheduler.ts.backup` - 既存スケジューラーのバックアップ

## 🔄 動作フロー

### 自動実行（スケジュール）
1. Apify Schedulerが設定時刻にApify Taskを実行
2. Apify Taskがアクティブなdailyキーワードを取得
3. 各キーワードでスクレイピングを実行
4. 結果をNext.jsの`/api/run-webhook`にPOST
5. Next.jsがデータベースを更新・履歴を記録

### 手動実行
1. 管理画面から手動実行ボタンをクリック
2. `/api/run-scraper`が呼び出される
3. ローカルのスクレイピング機能を使用
4. 結果をデータベースに直接保存

## 🔧 API仕様

### Webhook受信API (`/api/run-webhook`)

**POST リクエスト:**
```json
{
  "keywordId": 123,
  "keyword": "検索キーワード",
  "status": "COMPLETED",
  "profileCount": 45,
  "executionType": "scheduled",
  "timestamp": "2024-01-01T13:00:00.000Z"
}
```

**認証:** `Authorization: Bearer {WEBHOOK_SECRET}`

### 手動実行API (`/api/run-scraper`)

**POST リクエスト:**
```json
{
  "keywordId": 123,
  "keyword": "検索キーワード",
  "maxProfiles": 20,
  "timeout": 600000
}
```

## 🛠️ トラブルシューティング

### Webhook認証エラー
- `WEBHOOK_SECRET`が正しく設定されているか確認
- ApifyとNext.jsで同じ値を使用しているか確認

### スケジューラーが動作しない
- Apify Schedulerの設定を確認
- cron式が正しいか確認
- Actorの入力パラメータを確認

### データベース更新エラー
- Prisma接続設定を確認
- データベーススキーマが最新か確認

## 📊 監視とログ

### Apify側
- Apifyコンソールでタスク実行ログを確認
- 失敗時のエラーメッセージを確認

### Next.js側
- Vercelのログでwebhook受信状況を確認
- データベースの`collectionHistory`テーブルで実行履歴を確認

## 🔄 ロールバック手順

移行に問題がある場合、以下の手順で元に戻せます：

1. Apify Schedulerを無効化
2. `scripts/scheduler.ts.backup`を`scripts/scheduler.ts`にリネーム
3. `npm run scheduler`でローカルスケジューラーを再開

## 📝 注意事項

- 移行後は`scripts/scheduler.ts`は使用されません
- 手動実行機能は引き続き利用可能です
- データベーススキーマの変更は不要です
- 既存の管理画面はそのまま使用できます