'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { hasAdminSession, subscribeAdminSession } from '@/data/admin-session';
import { lockAdmin } from '@/data/auth';
import { getAuth } from '@/data/settings-store';
import { PinDialog } from './pin-dialog';

type AdminContextValue = {
  /** PIN bilgisi okundu mu? */
  ready: boolean;
  isAdmin: boolean;
  /** Yönetici girişi penceresini açar */
  openPin: () => void;
  lock: () => void;
};

const AdminContext = createContext<AdminContextValue | null>(null);

const notAdminOnServer = () => false;

export function AdminProvider({ children }: { children: ReactNode }) {
  // Veritabanı açılamazsa burada çökmeyelim; asıl hata sayfa içinde gösterilir.
  const auth = useLiveQuery(() => getAuth().catch(() => null), []);
  const version = auth?.version ?? null;
  const isAdmin = useSyncExternalStore(
    subscribeAdminSession,
    () => version !== null && hasAdminSession(version),
    notAdminOnServer,
  );
  const [pinOpen, setPinOpen] = useState(false);

  const value = useMemo<AdminContextValue>(
    () => ({ ready: auth !== undefined, isAdmin, openPin: () => setPinOpen(true), lock: lockAdmin }),
    [auth, isAdmin],
  );

  return (
    <AdminContext value={value}>
      {children}
      <PinDialog open={pinOpen} onClose={() => setPinOpen(false)} />
    </AdminContext>
  );
}

export function useAdmin(): AdminContextValue {
  const context = useContext(AdminContext);
  if (!context) throw new Error('useAdmin, AdminProvider içinde kullanılmalı.');
  return context;
}
