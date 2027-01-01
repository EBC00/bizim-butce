'use client';
import { ChevronRight, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { IconButton, iconButtonClass } from '@/components/ui/button';
import { Money } from '@/components/ui/misc';
import type { TransactionItem } from '@/data/transactions';
import { CategoryIcon } from '@/lib/category-icons';
import { cn } from '@/lib/cn';
import { paymentMethodLabel, type TransactionType } from '@/lib/constants';
import { formatDateTR } from '@/lib/dates';

export const editHref = (id: string) => `/islemler/duzenle/?id=${encodeURIComponent(id)}`;

export function TypeIcon({ icon, type, size = 'md' }: { icon: string; type: TransactionType; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        size === 'sm' ? 'size-8' : 'size-10',
        type === 'INCOME' ? 'bg-income-soft text-income-ink' : 'bg-expense-soft text-expense-ink',
      )}
    >
      <CategoryIcon icon={icon} className={size === 'sm' ? 'size-4' : 'size-5'} />
    </span>
  );
}

function metaLine(t: TransactionItem): string {
  return [t.categoryName !== t.title ? t.categoryName : null, t.personName, formatDateTR(t.date)]
    .filter(Boolean)
    .join(' · ');
}

/** Kart görünümlü liste (telefon ve özet ekranı). Yöneticide satıra dokununca düzenleme açılır. */
export function TransactionList({ items, editable }: { items: TransactionItem[]; editable: boolean }) {
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((t) => {
        const content = (
          <>
            <TypeIcon icon={t.categoryIcon} type={t.type} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-900">{t.title}</p>
              <p className="truncate text-sm text-slate-500">{metaLine(t)}</p>
            </div>
            <Money amount={t.amount} type={t.type} className="text-sm font-semibold" />
          </>
        );
        return (
          <li key={t.id}>
            {editable ? (
              <Link
                href={editHref(t.id)}
                className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-slate-50"
                aria-label={`${t.title} kaydını düzenle`}
              >
                {content}
                <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
              </Link>
            ) : (
              <div className="flex items-center gap-3 py-3">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Masaüstü için tablo görünümü */
export function TransactionTable({
  items,
  editable,
  onDelete,
}: {
  items: TransactionItem[];
  editable: boolean;
  onDelete: (t: TransactionItem) => void;
}) {
  return (
    <table className="w-full text-sm">
      <thead className="border-b border-slate-200 text-left text-xs text-slate-500">
        <tr>
          <th scope="col" className="px-4 py-3 font-medium">
            Tarih
          </th>
          <th scope="col" className="px-4 py-3 font-medium">
            Ad
          </th>
          <th scope="col" className="px-4 py-3 font-medium">
            Kategori
          </th>
          <th scope="col" className="px-4 py-3 font-medium">
            Kişi
          </th>
          <th scope="col" className="px-4 py-3 font-medium">
            Ödeme
          </th>
          <th scope="col" className="px-4 py-3 text-right font-medium">
            Tutar
          </th>
          {editable && (
            <th scope="col" className="w-24 px-2 py-3">
              <span className="sr-only">İşlemler</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {items.map((t) => (
          <tr key={t.id} className="hover:bg-slate-50/70">
            <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">{formatDateTR(t.date)}</td>
            <td className="max-w-64 px-4 py-3">
              <p className="truncate font-medium text-slate-900">{t.title}</p>
              {t.description && <p className="truncate text-slate-500">{t.description}</p>}
            </td>
            <td className="px-4 py-3">
              <span className="inline-flex items-center gap-2 text-slate-700">
                <CategoryIcon icon={t.categoryIcon} className="size-4 shrink-0 text-slate-500" />
                {t.categoryName}
              </span>
            </td>
            <td className="px-4 py-3 text-slate-700">{t.personName ?? '—'}</td>
            <td className="px-4 py-3 text-slate-700">{paymentMethodLabel(t.paymentMethod) || '—'}</td>
            <td className="px-4 py-3 text-right font-medium">
              <Money amount={t.amount} type={t.type} />
            </td>
            {editable && (
              <td className="px-2 py-2">
                <div className="flex justify-end">
                  <Link href={editHref(t.id)} className={iconButtonClass} aria-label={`${t.title} düzenle`} title="Düzenle">
                    <Pencil />
                  </Link>
                  <IconButton label={`${t.title} sil`} onClick={() => onDelete(t)}>
                    <Trash2 />
                  </IconButton>
                </div>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
