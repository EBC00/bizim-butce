'use client';
import { useEffect } from 'react';
import { BASE_PATH } from '@/data/viewer-mode';

/** Uygulama dosyalarını cihazda saklar (bkz. scripts/sw.template.js). Geliştirmede kapalıdır. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || window.location.hostname === 'localhost') return;
    navigator.serviceWorker
      ?.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/`, updateViaCache: 'none' })
      .catch((error: unknown) => console.warn('[Bizim Bütçe] Çevrimdışı kayıt yapılamadı', error));
  }, []);
  return null;
}
