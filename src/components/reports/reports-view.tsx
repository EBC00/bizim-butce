'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Minus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useState } from 'react';
import { CategoryBars } from '@/components/charts/category-bars';
import { CHART, ChartCard, ChartEmpty, td, tdRight, th, thRight } from '@/components/charts/chart-parts';
import { DailyChart, DailyTable } from '@/components/charts/daily-chart';
import { MonthlyChart, MonthlyLegend, MonthlyTable } from '@/components/charts/monthly-chart';
import { Button, IconButton } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Select } from '@/components/ui/field';
import { PageHeader, Skeleton, signedTL } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import {
  changeRatio,
  loadAvailableYears,
  loadMonthReport,
  loadYearReport,
  yearMonthOf,
  type CategoryComparison,
  type Totals,
} from '@/data/reports';
import { useToday } from '@/lib/client';
import { cn } from '@/lib/cn';
import { monthKey, monthLabel, parseMonthKey, shiftMonth, type YearMonth } from '@/lib/dates';
import { formatPercent, formatTL } from '@/lib/money';

/** Değişim metni: "+%12,3", "−%4,0", önceki 0 ise "yeni" */
function changeText(current: number, previous: number): string {
  const ratio = changeRatio(current, previous);
  if (ratio === null) return current === 0 ? '—' : 'yeni';
  if (Math.abs(ratio) < 0.0005) return '%0';
  return `${ratio > 0 ? '+' : '−'}${formatPercent(Math.abs(ratio))}`;
}

/** Sayı farkı: +2, −1, 0 */
function signedCount(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0';
}

function ChangeBadge({ current, previous }: { current: number; previous: number }) {
  const diff = current - previous;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-slate-600">
      {diff > 0 ? (
        <ArrowUp className="size-3.5" aria-hidden />
      ) : diff < 0 ? (
        <ArrowDown className="size-3.5" aria-hidden />
      ) : (
        <Minus className="size-3.5" aria-hidden />
      )}
      {changeText(current, previous)}
    </span>
  );
}

function SummaryTiles({ current, previous, previousLabel }: { current: Totals; previous: Totals; previousLabel: string }) {
  const tiles = [
    { label: 'Gelir', value: current.income, prev: previous.income, color: CHART.income },
    { label: 'Gider', value: current.expense, prev: previous.expense, color: CHART.expense },
    { label: 'Bakiye', value: current.balance, prev: previous.balance, color: null },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {tiles.map((tile) => (
        <Card key={tile.label} padding="compact">
          <p className="flex items-center gap-2 text-sm text-slate-600">
            {tile.color && <span className="size-2.5 rounded-sm" style={{ backgroundColor: tile.color }} aria-hidden />}
            {tile.label}
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">{signedTL(tile.value)}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
            <span>
              {previousLabel}: {signedTL(tile.prev)}
            </span>
            <ChangeBadge current={tile.value} previous={tile.prev} />
          </p>
        </Card>
      ))}
    </div>
  );
}

function ComparisonTable({
  current,
  previous,
  currentLabel,
  previousLabel,
}: {
  current: Totals;
  previous: Totals;
  currentLabel: string;
  previousLabel: string;
}) {
  const rows = [
    { label: 'Gelir', a: current.income, b: previous.income },
    { label: 'Gider', a: current.expense, b: previous.expense },
    { label: 'Bakiye', a: current.balance, b: previous.balance },
    { label: 'Kayıt sayısı', a: current.count, b: previous.count, plain: true },
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-slate-200">
          <tr>
            <th scope="col" className={th}>
              <span className="sr-only">Kalem</span>
            </th>
            <th scope="col" className={thRight}>
              {currentLabel}
            </th>
            <th scope="col" className={thRight}>
              {previousLabel}
            </th>
            <th scope="col" className={thRight}>
              Fark
            </th>
            <th scope="col" className={thRight}>
              Değişim
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className={cn(td, 'text-left font-medium text-slate-900')}>
                {row.label}
              </th>
              <td className={tdRight}>{row.plain ? row.a : signedTL(row.a)}</td>
              <td className={tdRight}>{row.plain ? row.b : signedTL(row.b)}</td>
              <td className={tdRight}>{row.plain ? signedCount(row.a - row.b) : signedTL(row.a - row.b, { showPlus: true })}</td>
              <td className={tdRight}>{changeText(row.a, row.b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryComparisonTable({ rows, previousLabel }: { rows: CategoryComparison[]; previousLabel: string }) {
  return (
    <div className="overflow-x-auto">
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
              {previousLabel}
            </th>
            <th scope="col" className={thRight}>
              Değişim
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row.categoryId}>
              <td className={td}>{row.name}</td>
              <td className={tdRight}>{formatTL(row.amount)}</td>
              <td className={tdRight}>{row.amount > 0 ? formatPercent(row.share) : '—'}</td>
              <td className={tdRight}>{formatTL(row.previous)}</td>
              <td className={tdRight}>{changeText(row.amount, row.previous)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ReportsView() {
  const uid = useId();
  const params = useSearchParams();
  const router = useRouter();
  const today = useToday();
  const currentYm = yearMonthOf(today);
  const ym = parseMonthKey(params.get('ay')) ?? currentYm;
  const yearParam = Number(params.get('yil'));
  const year = Number.isInteger(yearParam) && yearParam >= 1900 && yearParam <= 2200 ? yearParam : ym.year;
  const [categoryType, setCategoryType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');

  const month = useLiveQuery(() => loadMonthReport(ym, today), [ym.year, ym.month, today]);
  const yearReport = useLiveQuery(() => loadYearReport(year), [year]);
  const years = useLiveQuery(() => loadAvailableYears(today), [today]);

  function go(next: { ay?: YearMonth; yil?: number | null }) {
    const nextYm = next.ay ?? ym;
    const nextYear = next.yil === null ? null : (next.yil ?? (params.get('yil') ? year : null));
    const query = new URLSearchParams();
    if (monthKey(nextYm) !== monthKey(currentYm)) query.set('ay', monthKey(nextYm));
    if (nextYear !== null && nextYear !== nextYm.year) query.set('yil', String(nextYear));
    const text = query.toString();
    router.replace(`/raporlar/${text ? `?${text}` : ''}`, { scroll: false });
  }

  const isCurrentMonth = monthKey(ym) === monthKey(currentYm);
  const previousLabel = monthLabel(shiftMonth(ym, -1));
  const categoryRows = month ? (categoryType === 'EXPENSE' ? month.expenseCategories : month.incomeCategories) : [];
  const yearCategories = yearReport?.expenseCategories ?? [];

  return (
    <div className="space-y-5">
      <PageHeader title="Raporlar" description="Aylık ve yıllık gelir-gider analizi." />

      <section aria-labelledby={`${uid}-month`} className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <IconButton label="Önceki ay" onClick={() => go({ ay: shiftMonth(ym, -1) })}>
            <ChevronLeft />
          </IconButton>
          <h2 id={`${uid}-month`} className="min-w-36 text-center text-lg font-semibold text-slate-900">
            {monthLabel(ym)}
          </h2>
          <IconButton label="Sonraki ay" onClick={() => go({ ay: shiftMonth(ym, 1) })}>
            <ChevronRight />
          </IconButton>
          {!isCurrentMonth && (
            <Button variant="ghost" size="sm" onClick={() => go({ ay: currentYm })}>
              Bu aya dön
            </Button>
          )}
        </div>

        {!month ? (
          <Skeleton className="h-64" />
        ) : (
          <>
            <SummaryTiles current={month.current} previous={month.previous} previousLabel="Önceki ay" />

            <Card>
              <CardHeader title="Önceki ayla karşılaştırma" description={`${monthLabel(ym)} ve ${previousLabel}`} />
              <ComparisonTable
                current={month.current}
                previous={month.previous}
                currentLabel={monthLabel(ym)}
                previousLabel={previousLabel}
              />
            </Card>

            <ChartCard
              title="Günlük gider"
              description={
                month.dailyAverage > 0
                  ? `Kesikli çizgi: günlük ortalama ${formatTL(month.dailyAverage)} (${month.averageDays} gün)`
                  : 'Kesikli çizgi günlük ortalamayı gösterir.'
              }
              chart={<DailyChart data={month.daily} average={month.dailyAverage} />}
              table={<DailyTable data={month.daily} />}
              empty={month.current.expense > 0 ? undefined : <ChartEmpty text="Bu ay gider kaydı yok." />}
            />

            <div className="grid gap-5 lg:grid-cols-5">
              <div className="lg:col-span-3">
              <ChartCard
                title="Kategori analizi"
                description={categoryType === 'EXPENSE' ? 'Giderlerin dağılımı' : 'Gelirlerin dağılımı'}
                action={
                  <Segmented
                    size="sm"
                    label="Tür"
                    value={categoryType}
                    onChange={setCategoryType}
                    options={[
                      { value: 'EXPENSE', label: 'Gider' },
                      { value: 'INCOME', label: 'Gelir' },
                    ]}
                  />
                }
                chart={
                  <CategoryBars
                    items={categoryRows.filter((row) => row.amount > 0)}
                    color={categoryType === 'EXPENSE' ? CHART.expense : CHART.income}
                  />
                }
                table={<CategoryComparisonTable rows={categoryRows} previousLabel={previousLabel} />}
                empty={
                  categoryRows.some((row) => row.amount > 0) ? undefined : (
                    <ChartEmpty text={categoryType === 'EXPENSE' ? 'Bu ay gider yok.' : 'Bu ay gelir yok.'} />
                  )
                }
              />
              </div>
              <Card className="lg:col-span-2">
                <CardHeader title="Kişilere göre" description={monthLabel(ym)} />
                {month.people.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">Bu ay kayıt yok.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b border-slate-200">
                        <tr>
                          <th scope="col" className={th}>
                            Kişi
                          </th>
                          <th scope="col" className={thRight}>
                            Gelir
                          </th>
                          <th scope="col" className={thRight}>
                            Gider
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {month.people.map((p) => (
                          <tr key={p.personId ?? 'yok'}>
                            <td className={td}>{p.name}</td>
                            <td className={tdRight}>{formatTL(p.income)}</td>
                            <td className={tdRight}>{formatTL(p.expense)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby={`${uid}-year`} className="space-y-4 border-t border-slate-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={`${uid}-year`} className="text-lg font-semibold text-slate-900">
            Yıllık özet
          </h2>
          <div className="w-36">
            <Select
              aria-label="Yıl seç"
              value={String(year)}
              onChange={(e) => go({ yil: Number(e.target.value) === ym.year ? null : Number(e.target.value) })}
            >
              {(years ?? [year]).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {!yearReport ? (
          <Skeleton className="h-64" />
        ) : (
          <>
            <SummaryTiles current={yearReport.totals} previous={yearReport.previous} previousLabel={`${year - 1}`} />
            <div className="grid gap-5 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <ChartCard
                  title={`${year} aylık gelir ve gider`}
                  legend={<MonthlyLegend />}
                  chart={<MonthlyChart data={yearReport.monthly} />}
                  table={<MonthlyTable data={yearReport.monthly} />}
                  empty={yearReport.totals.count > 0 ? undefined : <ChartEmpty text={`${year} yılında kayıt yok.`} />}
                />
              </div>
              <Card className="lg:col-span-2">
                <CardHeader title={`${year} en çok harcanan kategoriler`} />
                {yearCategories.length > 0 ? (
                  <CategoryBars items={yearCategories} limit={8} />
                ) : (
                  <p className="py-6 text-center text-sm text-slate-500">Bu yıl gider yok.</p>
                )}
              </Card>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
