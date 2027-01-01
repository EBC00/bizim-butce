'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { CloudOff } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { AppLoading } from '@/components/layout/logo';
import { Button } from '@/components/ui/button';
import { EmptyState, Notice } from '@/components/ui/misc';
import { errorMessage } from '@/data/errors';
import { getViewerMeta, refreshViewer } from '@/data/viewer';
import { leaveViewerMode } from '@/data/viewer-mode';
import { formatDateTimeTR } from '@/lib/dates';

const REFRESH_MS = 3 * 60_000;
const ADMIN_PAGES = ['/islemler/yeni', '/islemler/duzenle', '/ayarlar'];

/** Linki açan kişi için: kayıtları indirir, güncel tutar, yönetici sayfalarını kapatır */
export function ViewerGate({ children }: { children: ReactNode }) {
  const meta = useLiveQuery(() => getViewerMeta(), []);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const blocked = ADMIN_PAGES.some((page) => pathname.startsWith(page));

  useEffect(() => {
    if (blocked) router.replace('/');
  }, [blocked, router]);

  useEffect(() => {
    let alive = true;
    let last = 0;
    const refresh = () => {
      if (document.visibilityState === 'hidden' || Date.now() - last < 20_000) return;
      last = Date.now();
      refreshViewer().then(
        () => alive && setError(null),
        (e: unknown) => alive && setError(errorMessage(e)),
      );
    };
    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [attempt]);

  if (!meta && error) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <EmptyState
          icon={CloudOff}
          title="Kayıtlar açılamadı"
          description={error}
          action={
            <Button
              onClick={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            >
              Tekrar dene
            </Button>
          }
        />
      </div>
    );
  }
  if (!meta || blocked) return <AppLoading />;
  return (
    <>
      {children}
      <footer className="mx-auto max-w-6xl space-y-3 px-4 pb-24 text-center text-xs text-slate-500 md:pb-8">
        {error && <Notice tone="warning">Son kayıtlar alınamadı, eski hâli görünüyor. {error}</Notice>}
        <p>
          Sadece görüntüleme · Son güncelleme: {formatDateTimeTR(meta.publishedAt)} ·{' '}
          <button type="button" className="underline underline-offset-2" onClick={leaveViewerMode}>
            Çık
          </button>
        </p>
      </footer>
    </>
  );
}
