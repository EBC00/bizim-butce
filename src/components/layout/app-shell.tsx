'use client';
import {
  ChartColumn,
  LayoutDashboard,
  ListOrdered,
  Lock,
  LockKeyhole,
  Plus,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createElement, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useAdmin } from '@/components/admin/admin-provider';
import { ShareSync } from '@/components/share/share-sync';
import { LinkPending } from '@/components/ui/link-pending';
import { Badge } from '@/components/ui/misc';
import { Button, ButtonLink, IconButton } from '@/components/ui/button';
import { isViewer } from '@/data/viewer-mode';
import { cn } from '@/lib/cn';
import { Logo } from './logo';

type NavItem = { href: string; label: string; icon: LucideIcon; match: (path: string) => boolean };

const NAV: NavItem[] = [
  { href: '/', label: 'Özet', icon: LayoutDashboard, match: (p) => p === '/' },
  {
    href: '/islemler/',
    label: 'İşlemler',
    icon: ListOrdered,
    match: (p) => p.startsWith('/islemler') && !p.startsWith('/islemler/yeni'),
  },
  { href: '/raporlar/', label: 'Raporlar', icon: ChartColumn, match: (p) => p.startsWith('/raporlar') },
  { href: '/ayarlar/', label: 'Ayarlar', icon: Settings, match: (p) => p.startsWith('/ayarlar') },
];

/** Linki açan kişi yalnızca görüntüleme sayfalarını görür */
const MENU = isViewer ? NAV.filter((item) => item.href !== '/ayarlar/') : NAV;

function normalizePath(pathname: string | null): string {
  if (!pathname) return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = normalizePath(usePathname());

  return (
    <div className="min-h-dvh pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link href="/" className="flex items-center gap-2.5 font-semibold text-slate-900">
            <Logo />
            <span>Bizim Bütçe</span>
          </Link>
          <nav aria-label="Ana menü" className="hidden items-center gap-1 md:flex">
            {MENU.map((item) => {
              const active = item.match(path);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )}
                >
                  {item.label}
                  <LinkPending />
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <div className={cn('hidden gap-2', !isViewer && 'lg:flex')}>
              <ButtonLink href="/islemler/yeni/?tur=gelir" variant="secondary" size="sm">
                <Plus /> Gelir
              </ButtonLink>
              <ButtonLink href="/islemler/yeni/?tur=gider" size="sm">
                <Plus /> Gider
              </ButtonLink>
            </div>
            {isViewer ? <Badge>Sadece görüntüleme</Badge> : <AdminStatus />}
          </div>
        </div>
      </header>
      {!isViewer && <ShareSync />}

      <main className="mx-auto max-w-6xl px-4 py-5 sm:py-8">{children}</main>

      <BottomNav path={path} />
    </div>
  );
}

function AdminStatus() {
  const { ready, isAdmin, openPin, lock } = useAdmin();
  if (!ready) return null;
  if (!isAdmin) {
    return (
      <Button variant="secondary" size="sm" onClick={openPin}>
        <LockKeyhole />
        <span className="hidden sm:inline">Yönetici girişi</span>
        <span className="sm:hidden">Giriş</span>
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
        <ShieldCheck className="size-3.5" aria-hidden />
        Yönetici
      </span>
      <IconButton
        label="Kilitle"
        onClick={() => {
          lock();
          toast('Kilitlendi. Görüntüleme modundasın.');
        }}
      >
        <Lock />
      </IconButton>
    </div>
  );
}

function BottomNav({ path }: { path: string }) {
  const addActive = path.startsWith('/islemler/yeni');
  return (
    <nav
      aria-label="Alt menü"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md auto-cols-fr grid-flow-col items-center">
        {MENU.slice(0, 2).map((item) => (
          <BottomItem key={item.href} item={item} active={item.match(path)} />
        ))}
        <li className={isViewer ? 'hidden' : 'flex justify-center'}>
          <Link
            href="/islemler/yeni/?tur=gider"
            aria-label="Yeni kayıt"
            aria-current={addActive ? 'page' : undefined}
            className="flex size-12 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg shadow-slate-900/20 active:bg-slate-800"
          >
            <Plus className="size-6" aria-hidden />
            <LinkPending />
          </Link>
        </li>
        {MENU.slice(2).map((item) => (
          <BottomItem key={item.href} item={item} active={item.match(path)} />
        ))}
      </ul>
    </nav>
  );
}

function BottomItem({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium',
          active ? 'text-slate-900' : 'text-slate-500',
        )}
      >
        {createElement(item.icon, { className: 'size-[22px]', 'aria-hidden': true, strokeWidth: active ? 2.25 : 1.75 })}
        {item.label}
        <LinkPending />
      </Link>
    </li>
  );
}
