'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { getSetupStatus } from '@/data/auth';
import { ViewerGate } from '@/components/share/viewer-gate';
import { isViewer } from '@/data/viewer-mode';
import { useIsClient } from '@/lib/client';
import { AppLoading } from './logo';

/**
 * Veriler tarayıcıda olduğu için sayfa içeriği yalnızca tarayıcıda çizilir.
 * Kurulum yapılmamışsa kurulum sayfasına yönlendirir.
 */
export function SetupGate({ children }: { children: ReactNode }) {
  const isClient = useIsClient();
  if (!isClient) return <AppLoading />;
  return isViewer ? <ViewerGate>{children}</ViewerGate> : <SetupCheck>{children}</SetupCheck>;
}

function SetupCheck({ children }: { children: ReactNode }) {
  const status = useLiveQuery(() => getSetupStatus(), []);
  const router = useRouter();

  useEffect(() => {
    if (status === 'needs-setup') router.replace('/kurulum/');
  }, [status, router]);

  if (status !== 'ready') return <AppLoading />;
  return <>{children}</>;
}
