import type { LucideIcon } from 'lucide-react';
import { createElement, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { TransactionType } from '@/lib/constants';
import { formatTL } from '@/lib/money';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <div className="mt-1 text-sm text-slate-600">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center px-4 py-10 text-center', className)}>
      {icon && (
        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          {createElement(icon, { className: 'size-6', 'aria-hidden': true })}
        </div>
      )}
      <p className="font-medium text-slate-900">{title}</p>
      {description && <div className="mt-1 max-w-sm text-sm text-slate-600">{description}</div>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-slate-200/70', className)} aria-hidden />;
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'success' | 'warning';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-700',
    success: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    warning: 'bg-amber-50 text-amber-900 ring-1 ring-amber-200',
  };
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium [&_svg]:size-3.5',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Eksi tutarlarda tire yerine gerçek eksi işareti kullanır: −1.250,00 TL */
export function signedTL(kurus: number, options: { noSuffix?: boolean; showPlus?: boolean } = {}): string {
  return formatTL(kurus, options).replace('-', '−');
}

/** Tutarı işaretle gösterir: gelir "+", gider "−" */
export function Money({ amount, type, className }: { amount: number; type?: TransactionType; className?: string }) {
  const sign = type === 'INCOME' ? '+' : type === 'EXPENSE' ? '−' : '';
  return (
    <span
      className={cn(
        'whitespace-nowrap tabular-nums',
        type === 'INCOME' && 'text-income-ink',
        type === 'EXPENSE' && 'text-expense-ink',
        className,
      )}
    >
      {sign}
      {type ? formatTL(amount) : signedTL(amount)}
    </span>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: 'info' | 'warning';
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border px-4 py-3 text-sm',
        tone === 'warning' ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-teal-200 bg-teal-50 text-teal-950',
        className,
      )}
    >
      {title && <p className="font-medium">{title}</p>}
      {children && <div className={title ? 'mt-1' : undefined}>{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
