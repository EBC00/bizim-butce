'use client';
import { LockKeyhole } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { useAdmin } from './admin-provider';
import { PinForm } from './pin-form';

/** Yönetici değilse içeriğin yerine PIN formu gösterir */
export function AdminOnly({
  children,
  title,
  description,
}: {
  children: ReactNode;
  title: string;
  description?: string;
}) {
  const { ready, isAdmin } = useAdmin();
  if (!ready) return <Skeleton className="h-72" />;
  if (isAdmin) return <>{children}</>;
  return (
    <Card className="mx-auto w-full max-w-md">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
          <LockKeyhole className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
        </div>
      </div>
      <PinForm />
    </Card>
  );
}

/** Görüntüleme modunda, yönetici işlemlerinin yerine çıkan kısa not */
export function AdminNote({ text = 'Değişiklik yapmak için yönetici girişi gerekir.' }: { text?: string }) {
  const { isAdmin, openPin } = useAdmin();
  if (isAdmin) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
      <span className="flex items-center gap-2">
        <LockKeyhole className="size-4 text-slate-500" aria-hidden />
        {text}
      </span>
      <Button size="sm" variant="secondary" onClick={openPin}>
        Yönetici girişi
      </Button>
    </div>
  );
}
