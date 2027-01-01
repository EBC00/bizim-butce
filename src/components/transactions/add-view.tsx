'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AdminOnly } from '@/components/admin/admin-only';
import { useAdmin } from '@/components/admin/admin-provider';
import { InstallHint } from '@/components/install-hint';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader, Skeleton } from '@/components/ui/misc';
import { listCategories } from '@/data/categories';
import { listPeople } from '@/data/people';
import { loadMonthTotals } from '@/data/reports';
import { recentlyAdded } from '@/data/transactions';
import { useToday } from '@/lib/client';
import { typeFromSlug, type TransactionType } from '@/lib/constants';
import { formatTL } from '@/lib/money';
import { TransactionForm, newTransactionValues } from './transaction-form';
import { TransactionList } from './transaction-list';

export function AddView() {
  const params = useSearchParams();
  const type = typeFromSlug(params.get('tur')) ?? 'EXPENSE';
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <InstallHint />
      <PageHeader title="Yeni kayıt" description={<MonthSummary />} />
      <AdminOnly title="Kayıt eklemek için PIN gir" description="“Bu cihazda hatırla” dersen telefonunda bir daha sorulmaz.">
        <div className="space-y-5">
          <AddForm key={type} type={type} />
          <RecentlyAdded />
        </div>
      </AdminOnly>
    </div>
  );
}

function MonthSummary() {
  const today = useToday();
  const totals = useLiveQuery(() => loadMonthTotals(today), [today]);
  if (!totals) return <span className="invisible">Yükleniyor</span>;
  return (
    <span>
      Bu ay gider <strong className="font-semibold tabular-nums text-slate-800">{formatTL(totals.expense)}</strong>
      <span className="mx-1.5 text-slate-300">·</span>
      gelir <strong className="font-semibold tabular-nums text-slate-800">{formatTL(totals.income)}</strong>
    </span>
  );
}

function AddForm({ type }: { type: TransactionType }) {
  const data = useLiveQuery(async () => {
    const [categories, people] = await Promise.all([
      listCategories({ includeInactive: true }),
      listPeople({ includeInactive: true }),
    ]);
    return { categories, people };
  }, []);

  if (!data) return <Skeleton className="h-[30rem]" />;
  if (!data.people.some((p) => p.isActive)) {
    return (
      <Card>
        <EmptyState
          icon={UserPlus}
          title="Önce bir kişi ekle"
          description="Kayıtlarda geliri kimin aldığını, harcamayı kimin yaptığını seçebilmek için en az bir kişi gerekli."
          action={<ButtonLink href="/ayarlar/#kisiler">Kişi ekle</ButtonLink>}
        />
      </Card>
    );
  }
  return (
    <Card>
      <TransactionForm
        mode="add"
        initial={newTransactionValues(type, data.people)}
        categories={data.categories}
        people={data.people}
      />
    </Card>
  );
}

function RecentlyAdded() {
  const items = useLiveQuery(() => recentlyAdded(5), []);
  const { isAdmin } = useAdmin();
  if (!items || items.length === 0) return null;
  return (
    <Card>
      <CardHeader
        title="Son eklenenler"
        action={
          <Link href="/islemler/" className="text-sm font-medium text-teal-700 hover:underline">
            Tümü
          </Link>
        }
        className="mb-1"
      />
      <TransactionList items={items} editable={isAdmin} />
    </Card>
  );
}
