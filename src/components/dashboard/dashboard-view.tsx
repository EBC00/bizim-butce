'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDownLeft, ArrowUpRight, Plus, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAdmin } from '@/components/admin/admin-provider';
import { CategoryBars, CategoryTable } from '@/components/charts/category-bars';
import { ChartCard, ChartEmpty } from '@/components/charts/chart-parts';
import { MonthlyChart, MonthlyLegend, MonthlyTable } from '@/components/charts/monthly-chart';
import { TransactionList } from '@/components/transactions/transaction-list';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader, Skeleton, signedTL } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { loadDashboard } from '@/data/reports';
import { isViewer } from '@/data/viewer-mode';
import { useToday } from '@/lib/client';
import { cn } from '@/lib/cn';
import type { TransactionType } from '@/lib/constants';
import { formatDateTR, monthLabel, weekdayTR } from '@/lib/dates';
import { formatTL } from '@/lib/money';

function StatTile({ label, amount, type }: { label: string; amount: number; type: TransactionType }) {
  return (
    <Card padding="tile">
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <span
          className={cn(
            'flex size-7 shrink-0 items-center justify-center rounded-full',
            type === 'INCOME' ? 'bg-income-soft text-income-ink' : 'bg-expense-soft text-expense-ink',
          )}
        >
          {type === 'INCOME' ? (
            <ArrowDownLeft className="size-4" aria-hidden />
          ) : (
            <ArrowUpRight className="size-4" aria-hidden />
          )}
        </span>
        <span className="leading-tight">{label}</span>
      </div>
      <p className="mt-2 text-[17px] font-semibold tracking-tight text-slate-900 sm:text-2xl">{formatTL(amount)}</p>
    </Card>
  );
}

export function DashboardView() {
  const today = useToday();
  const { isAdmin } = useAdmin();
  const data = useLiveQuery(() => loadDashboard(today), [today]);
  const [categoryScope, setCategoryScope] = useState<'month' | 'all'>('month');

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-36" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  const { totals, month, monthly, recent } = data;
  const categories = categoryScope === 'month' ? data.categoriesMonth : data.categoriesAll;
  const hasMonthly = monthly.some((m) => m.income > 0 || m.expense > 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Özet"
        description={`${formatDateTR(today)} ${weekdayTR(today)}`}
        actions={
          <div className={isViewer ? 'hidden' : 'flex gap-2 lg:hidden'}>
            <ButtonLink href="/islemler/yeni/?tur=gelir" variant="secondary" size="sm">
              <Plus /> Gelir
            </ButtonLink>
            <ButtonLink href="/islemler/yeni/?tur=gider" size="sm">
              <Plus /> Gider
            </ButtonLink>
          </div>
        }
      />

      {totals.count === 0 && (
        <Card>
          <EmptyState
            icon={Sparkles}
            title={isViewer ? 'Henüz kayıt yok' : 'Hoş geldin! Henüz kayıt yok.'}
            description={
              isViewer
                ? 'Kayıt girildiğinde burada görünecek.'
                : 'İlk gelirini ya da giderini ekle; özet, grafikler ve raporlar kendiliğinden dolacak.'
            }
            action={
              !isViewer && <>
                <ButtonLink href="/islemler/yeni/?tur=gider">
                  <Plus /> Gider ekle
                </ButtonLink>
                <ButtonLink href="/islemler/yeni/?tur=gelir" variant="secondary">
                  <Plus /> Gelir ekle
                </ButtonLink>
              </>
            }
          />
        </Card>
      )}

      <Card padding="lg">
        <p className="text-sm font-medium text-slate-600">Kalan bakiye</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-slate-900">
          <span className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
            {signedTL(totals.balance, { noSuffix: true })}
          </span>
          <span className="text-2xl font-medium text-slate-500">TL</span>
        </p>
        <p className="mt-2 text-sm text-slate-600">Tüm gelirlerden tüm giderler düşülerek hesaplanır.</p>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Toplam gelir" amount={totals.income} type="INCOME" />
        <StatTile label="Toplam gider" amount={totals.expense} type="EXPENSE" />
        <StatTile label="Bu ayki gelir" amount={month.income} type="INCOME" />
        <StatTile label="Bu ayki gider" amount={month.expense} type="EXPENSE" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Aylık gelir ve gider"
          description="Son 6 ay"
          legend={<MonthlyLegend />}
          chart={<MonthlyChart data={monthly} />}
          table={<MonthlyTable data={monthly} />}
          empty={hasMonthly ? undefined : <ChartEmpty text="Kayıt ekledikçe aylık grafik burada oluşacak." />}
        />
        <ChartCard
          title="Kategorilere göre gider"
          description={categoryScope === 'month' ? monthLabel(data.ym) : 'Tüm zamanlar'}
          action={
            <Segmented
              size="sm"
              label="Dönem"
              value={categoryScope}
              onChange={setCategoryScope}
              options={[
                { value: 'month', label: 'Bu ay' },
                { value: 'all', label: 'Tümü' },
              ]}
            />
          }
          chart={<CategoryBars items={categories} limit={7} />}
          table={<CategoryTable items={categories} />}
          empty={
            categories.length > 0 ? undefined : (
              <ChartEmpty text={categoryScope === 'month' ? 'Bu ay henüz gider yok.' : 'Henüz gider yok.'} />
            )
          }
        />
      </div>

      <Card>
        <CardHeader
          title="Son 10 işlem"
          className="mb-1"
          action={
            <Link href="/islemler/" className="text-sm font-medium text-teal-700 hover:underline">
              Tümünü gör
            </Link>
          }
        />
        {recent.length > 0 ? (
          <TransactionList items={recent} editable={isAdmin} />
        ) : (
          <p className="py-6 text-center text-sm text-slate-500">Henüz kayıt yok.</p>
        )}
      </Card>
    </div>
  );
}
