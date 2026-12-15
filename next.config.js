const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  pageExtensions: ['tsx', 'ts', 'jsx', 'js'],
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // カスタムpagesディレクトリのパスを指定
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    // pagesディレクトリのエイリアスを設定
    config.resolve.alias = {
      ...config.resolve.alias,
      '@/pages': path.join(__dirname, 'dashboard/pages'),
      '@/components': path.join(__dirname, 'dashboard/components'),
    };
    
    // 開発時のファイル監視最適化
    if (dev) {
      config.watchOptions = {
        poll: 1000,
        aggregateTimeout: 300,
        ignored: ['**/node_modules/**', '**/.git/**', '**/.next/**']
      };
    }
    
    return config;
  },
  // Next.jsにpagesディレクトリの場所を教える
  experimental: {
    // appDirは削除（無効なオプション）
  }
}

module.exports = nextConfig