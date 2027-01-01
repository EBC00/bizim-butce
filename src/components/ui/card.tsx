import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

// İç boşluk tek yerden seçilir (className ile p-* vermek çakışır)
const PADDING = {
  none: '',
  compact: 'p-4',
  tile: 'p-3.5 sm:p-5',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
} as const;

export function Card({
  className,
  children,
  padding = 'md',
  ...rest
}: ComponentProps<'section'> & { padding?: keyof typeof PADDING }) {
  return (
    <section className={cn('rounded-2xl border border-slate-200 bg-white', PADDING[padding], className)} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}
