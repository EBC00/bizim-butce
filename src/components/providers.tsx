'use client';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { ServiceWorker } from './service-worker';
import { AdminProvider } from './admin/admin-provider';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AdminProvider>
      {children}
      <ServiceWorker />
      <Toaster
        position="top-center"
        richColors
        closeButton
        duration={5000}
        offset={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
        mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
        toastOptions={{ classNames: { toast: 'font-sans' } }}
      />
    </AdminProvider>
  );
}
