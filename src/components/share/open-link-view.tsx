'use client';
import { Link2Off } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { AppLoading } from '@/components/layout/logo';
import { EmptyState } from '@/components/ui/misc';
import { getSetupStatus } from '@/data/auth';
import { enterViewerMode, isViewer, parseShareLink } from '@/data/viewer-mode';

function subscribeHash(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

/** Paylaşım linkinin açıldığı sayfa: görüntüleme moduna geçirip Özet'i açar */
export function OpenLinkView() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => null);
  const valid = hash !== null && parseShareLink(hash) !== null;

  useEffect(() => {
    const link = hash ? parseShareLink(hash) : null;
    if (!link) return;
    // Yönetici kendi linkini açarsa yalnızca bu sekme görüntüleme moduna geçer
    const check = isViewer ? Promise.resolve('needs-setup') : getSetupStatus().catch(() => 'needs-setup');
    void check.then((status) => enterViewerMode(link, status !== 'ready'));
  }, [hash]);

  if (hash === null || valid) return <AppLoading />;
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <EmptyState
        icon={Link2Off}
        title="Link eksik ya da hatalı"
        description="Linkin tamamını kopyaladığından emin ol ya da gönderen kişiden tekrar iste."
      />
    </div>
  );
}
