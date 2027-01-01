'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { buildBackup } from '@/data/backup';
import { getShare, syncShare } from '@/data/share';

/** Kayıtlar değişince yayını günceller; güncellenemezse yöneticiyi uyarır */
export function ShareSync() {
  const share = useLiveQuery(() => getShare(), []);
  const data = useLiveQuery(() => buildBackup(), []);
  const active = Boolean(share);

  useEffect(() => {
    if (!active || !data) return;
    const timer = window.setTimeout(() => void syncShare(), 1500);
    return () => window.clearTimeout(timer);
  }, [active, data]);

  useEffect(() => {
    if (!active) return;
    const sync = () => {
      if (document.visibilityState === 'visible') void syncShare();
    };
    const timer = window.setInterval(sync, 2 * 60_000);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
    };
  }, [active]);

  if (!share?.lastError) return null;
  return (
    <div className="border-b border-amber-200 bg-amber-50 text-sm text-amber-950" role="status">
      <p className="mx-auto flex max-w-6xl items-start gap-2 px-4 py-2.5">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Linkteki kayıtlar güncellenemedi. {share.lastError}{' '}
          <Link href="/ayarlar/#paylasim" className="font-medium underline underline-offset-2">
            Paylaşım ayarları
          </Link>
        </span>
      </p>
    </div>
  );
}
