import type { CategoryShare } from '@/data/reports';
import { CategoryIcon } from '@/lib/category-icons';
import { formatPercent, formatTL } from '@/lib/money';
import { CHART, td, tdRight, th, thRight } from './chart-parts';

/** Kategorilere göre sıralı yatay çubuklar (en büyük üstte) */
export function CategoryBars({
  items,
  limit,
  color = CHART.expense,
}: {
  items: CategoryShare[];
  limit?: number;
  color?: string;
}) {
  const shown = limit ? items.slice(0, limit) : items;
  const hidden = items.length - shown.length;
  const max = shown[0]?.amount ?? 0;
  return (
    <div>
      <ul className="space-y-3.5">
        {shown.map((item) => (
          <li key={item.categoryId}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-slate-800">
                <CategoryIcon icon={item.icon} className="size-4 shrink-0 text-slate-500" />
                <span className="truncate">{item.name}</span>
              </span>
              <span className="shrink-0 tabular-nums">
                <span className="font-medium text-slate-900">{formatTL(item.amount)}</span>
                <span className="ml-2 inline-block w-14 text-right text-slate-500">{formatPercent(item.share)}</span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5">
              <div
                className="h-2.5 rounded-r-[4px]"
                style={{ width: `${max > 0 ? Math.max(1.5, (item.amount / max) * 100) : 0}%`, backgroundColor: color }}
              />
            </div>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="mt-3 text-sm text-slate-500">ve {hidden} kategori daha</p>}
    </div>
  );
}

export function CategoryTable({ items }: { items: CategoryShare[] }) {
  return (
    <table className="w-full text-sm">
      <thead className="border-b border-slate-200">
        <tr>
          <th scope="col" className={th}>
            Kategori
          </th>
          <th scope="col" className={thRight}>
            Tutar
          </th>
          <th scope="col" className={thRight}>
            Pay
          </th>
          <th scope="col" className={thRight}>
            Kayıt
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {items.map((item) => (
          <tr key={item.categoryId}>
            <td className={td}>{item.name}</td>
            <td className={tdRight}>{formatTL(item.amount)}</td>
            <td className={tdRight}>{formatPercent(item.share)}</td>
            <td className={tdRight}>{item.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
