import type { MetadataRoute } from 'next';

// Statik dışa aktarımda dosya olarak üretilir (out/manifest.webmanifest)
export const dynamic = 'force-static';

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Bizim Bütçe',
    short_name: 'Bütçe',
    description: 'Aile gelir ve gider takibi',
    lang: 'tr',
    id: `${base}/`,
    // Ana ekrandaki simgeye dokununca doğrudan hızlı kayıt ekranı açılır
    start_url: `${base}/islemler/yeni/`,
    scope: `${base}/`,
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#ffffff',
    icons: [
      { src: `${base}/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `${base}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `${base}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
