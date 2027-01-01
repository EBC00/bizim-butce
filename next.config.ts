import type { NextConfig } from 'next';

// Bizim Bütçe GitHub Pages üzerinde statik site olarak yayınlanır:
//   https://<kullanıcı-adı>.github.io/<depo-adı>/
// Yayın sırasında NEXT_PUBLIC_BASE_PATH="/<depo-adı>" ayarlanır
// (bkz. scripts/deploy.mjs). Bilgisayarda denerken boş kalır.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const nextConfig: NextConfig = {
  output: 'export',
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
