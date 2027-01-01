'use client';
import { useState, type ReactNode } from 'react';
import { Card, CardHeader } from '@/components/ui/card';

/** Grafik renkleri: renk körlüğüne uygun, doğrulanmış mavi-turuncu çifti */
export const CHART = {
  income: '#257de0',
  expense: '#f47230',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  muted: '#666666',
} as const;

export function Legend({ items }: { items: ReadonlyArray<{ label: string; color: string }> }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

export function TooltipBox({
  title,
  rows,
}: {
  title: string;
  rows: ReadonlyArray<{ label: string; value: string; color?: string }>;
}) {
  return (
    <div className="min-w-44 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 font-medium text-slate-900">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center justify-between gap-4 text-slate-600">
          <span className="flex items-center gap-2">
            {row.color && <span className="size-2.5 rounded-sm" style={{ backgroundColor: row.color }} aria-hidden />}
            {row.label}
          </span>
          <span className="font-medium tabular-nums text-slate-900">{row.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Grafik kartı: her grafiğin bir de tablo görünümü vardır */
export function ChartCard({
  title,
  description,
  legend,
  chart,
  table,
  action,
  empty,
}: {
  title: string;
  description?: ReactNode;
  legend?: ReactNode;
  chart: ReactNode;
  table: ReactNode;
  action?: ReactNode;
  /** Doluysa grafik yerine bu gösterilir */
  empty?: ReactNode;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Card>
      <CardHeader
        title={title}
        description={description}
        action={
          <>
            {action}
            {!empty && (
              <button
                type="button"
                onClick={() => setView((v) => (v === 'chart' ? 'table' : 'chart'))}
                className="rounded-lg px-2 py-1 text-sm font-medium text-teal-700 hover:bg-teal-50"
              >
                {view === 'chart' ? 'Tablo' : 'Grafik'}
              </button>
            )}
          </>
        }
      />
      {empty ? (
        empty
      ) : view === 'chart' ? (
        <>
          {legend}
          {chart}
        </>
      ) : (
        <div className="overflow-x-auto">{table}</div>
      )}
    </Card>
  );
}

export function ChartEmpty({ text }: { text: string }) {
  return (
    <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50 px-4 text-center text-sm text-slate-500">
      {text}
    </div>
  );
}

/** Tablolar için ortak hücre sınıfları */
export const th = 'px-3 py-2 text-left text-xs font-medium text-slate-500';
export const thRight = 'px-3 py-2 text-right text-xs font-medium text-slate-500';
export const td = 'px-3 py-2 text-slate-700';
export const tdRight = 'px-3 py-2 text-right tabular-nums text-slate-900';
