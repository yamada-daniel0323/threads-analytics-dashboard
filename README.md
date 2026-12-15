# Threads Scraper & Dashboard

Threadsアカウントのスクレイピング機能と管理者ダッシュボードを統合したプロジェクトです。

## プロジェクト構造

```
threads-analytics-dashboard/
├── dashboard/                 # Next.js ダッシュボードアプリケーション
│   ├── components/           # Reactコンポーネント
│   │   └── Dashboard.tsx    # メインダッシュボードコンポーネント
│   ├── pages/               # Next.jsページ
│   │   ├── index.tsx        # ホームページ
│   │   └── _app.tsx         # アプリケーション設定
│   ├── api/                 # APIエンドポイント（将来用）
│   ├── lib/                 # ユーティリティライブラリ（将来用）
│   ├── types/               # TypeScript型定義（将来用）
│   └── globals.css          # グローバルスタイル
├── scraper/                  # Threadsスクレイピング機能
│   ├── src/                 # ソースコード
│   │   ├── main.js          # メインスクレイピングロジック
│   │   ├── routes.js        # ルーティング・条件判定
│   │   └── convert_to_csv.js # CSV変換ユーティリティ
│   ├── config/              # 設定ファイル
│   │   └── urls.json        # スクレイピング対象URL
│   ├── data/                # 出力データ
│   │   ├── all_profiles.json
│   │   ├── threads_profiles_new.csv
│   │   └── threads_profiles_new.txt
│   ├── logs/                # ログファイル（将来用）
│   └── package.json         # スクレイパー依存関係
├── threads-research/         # 元のApifyプロジェクト（残存ファイル）
├── package.json             # ルートプロジェクト設定
├── next.config.js           # Next.js設定
├── tailwind.config.js       # Tailwind CSS設定
├── tsconfig.json            # TypeScript設定
└── postcss.config.js        # PostCSS設定
```

## セットアップ

### 1. 依存関係のインストール

```bash
# ルートプロジェクト（ダッシュボード）の依存関係
npm install

# スクレイパーの依存関係
npm run scraper:install
```

### 2. 開発サーバーの起動

```bash
# ダッシュボードの起動
npm run dev
# → http://localhost:3000 でアクセス

# スクレイパーの実行
npm run scraper:dev
```

## 機能

### ダッシュボード機能
- 📊 統計情報の表示（ユーザー数、アカウント数など）
- 📋 収集ジョブの管理・監視
- 👥 ユーザー管理
- 📈 分析インサイト
- ⚙️ 設定管理

### スクレイピング機能
- 🔍 Threadsアカウントの自動検索
- 📝 条件に基づくフィルタリング
  - フォロワー数（100人以上）
  - 直近3日の投稿数
  - 平均いいね数
  - 引用投稿の有無
- 📊 結果のCSV/JSON出力
- 🔄 複数キーワードでの並行検索

## 技術スタック

### ダッシュボード
- **フレームワーク**: Next.js 14
- **UI**: React + TypeScript
- **スタイリング**: Tailwind CSS
- **アイコン**: カスタムSVGアイコン

### スクレイパー
- **ランタイム**: Node.js
- **スクレイピング**: Apify + Crawlee + Playwright
- **データ処理**: JavaScript

## 使用方法

### ダッシュボードの使用
1. `npm run dev` でダッシュボードを起動
2. ブラウザで http://localhost:3000 にアクセス
3. サイドバーから各機能にアクセス

### スクレイパーの使用
1. `scraper/config/urls.json` で対象URLを設定
2. `npm run scraper:dev` でスクレイピング実行
3. 結果は `scraper/data/` ディレクトリに出力

## 今後の拡張予定

- [ ] ダッシュボードとスクレイパーのAPI連携
- [ ] リアルタイム進捗表示
- [ ] 詳細な分析機能
- [ ] ユーザー認証システム
- [ ] データベース統合
- [ ] 自動スケジューリング機能

## ライセンス

MIT License

## Vercel へのデプロイ手順

Vercel にデプロイするための設定と手順です。

- 必要な環境変数を Vercel の Project Settings → Environment Variables に設定してください。
  - `DATABASE_URL`: Neon/Render/Cloud SQL などの PostgreSQL 接続文字列
  - `NEXTAUTH_URL`: 本番URL (例: https://your-project.vercel.app)
  - `NEXTAUTH_SECRET`: NextAuth 用のランダムな文字列
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Google OAuth を使う場合

- Prisma クライアントの生成とマイグレーションは `vercel.json` の `buildCommand` で自動実行されます。

### 手順
- GitHub にこのリポジトリをプッシュ
- Vercel で新規プロジェクトを作成し、このリポジトリをインポート
- 上記の環境変数をすべて設定
- デプロイを開始

### 注意点
- Apify/Crawlee ベースの `scraper` は Vercel Serverless では実行できません。スクレイピングは別のランタイム（専用サーバ、Vercel Cron + 外部ワーカー、Apify Actor など）で動かし、結果を DB に保存してください。
- `prisma/schema.prisma` に `binaryTargets = ["native", "debian-openssl-3.0.x"]` を設定してあります。Vercel の Linux 環境での互換性向上のためです。
- ビルドコマンドは `prisma generate && prisma migrate deploy && next build` です。DB 権限がない環境では `migrate deploy` を外すか、手動で適用してください。