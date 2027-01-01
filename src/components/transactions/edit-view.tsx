'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { SearchX, Trash2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { AdminOnly } from '@/components/admin/admin-only';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/modal';
import { EmptyState, Money, PageHeader, Skeleton } from '@/components/ui/misc';
import { listCategories } from '@/data/categories';
import { errorMessage } from '@/data/errors';
import { listPeople } from '@/data/people';
import { deleteTransaction, getTransaction, restoreTransaction, type TransactionItem } from '@/data/transactions';
import { formatDateTR } from '@/lib/dates';
import { kurusToInput } from '@/lib/money';
import { TransactionForm, type TransactionFormValues } from './transaction-form';

function goBack(router: ReturnType<typeof useRouter>) {
  if (window.history.length > 1) router.back();
  else router.push('/islemler/');
}

export function EditView() {
  const id = useSearchParams().get('id') ?? '';
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Kaydı düzenle" />
      <AdminOnly title="Düzenlemek için PIN gir">
        <EditLoader id={id} />
      </AdminOnly>
    </div>
  );
}

function toValues(t: TransactionItem): TransactionFormValues {
  return {
    type: t.type,
    title: t.title,
    amountText: kurusToInput(t.amount),
    dateText: formatDateTR(t.date),
    categoryId: t.categoryId,
    personId: t.personId ?? '',
    paymentMethod: t.paymentMethod ?? '',
    description: t.description ?? '',
  };
}

function EditLoader({ id }: { id: string }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const data = useLiveQuery(async () => {
    const [transaction, categories, people] = await Promise.all([
      id ? getTransaction(id) : Promise.resolve(null),
      listCategories({ includeInactive: true }),
      listPeople({ includeInactive: true }),
    ]);
    return { transaction, categories, people };
  }, [id]);

  if (!data || deleted) return <Skeleton className="h-[30rem]" />;
  const transaction = data.transaction;
  if (!transaction) {
    return (
      <Card>
        <EmptyState
          icon={SearchX}
          title="Kayıt bulunamadı"
          description="Bu kayıt silinmiş olabilir."
          action={<ButtonLink href="/islemler/">İşlemlere dön</ButtonLink>}
        />
      </Card>
    );
  }

  async function confirmDelete(t: TransactionItem) {
    setDeleting(true);
    try {
      await deleteTransaction(t.id);
      setDeleted(true);
      toast.success('Kayıt silindi.', {
        action: {
          label: 'Geri al',
          onClick: () => {
            restoreTransaction(t.id)
              .then(() => toast('Kayıt geri getirildi.'))
              .catch((error: unknown) => toast.error(errorMessage(error)));
          },
        },
      });
      router.push('/islemler/');
    } catch (error) {
      toast.error(errorMessage(error));
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <TransactionForm
          key={transaction.id}
          mode="edit"
          transactionId={transaction.id}
          initial={toValues(transaction)}
          categories={data.categories}
          people={data.people}
          onSaved={() => goBack(router)}
          onCancel={() => goBack(router)}
        />
      </Card>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-slate-900">Bu kaydı sil</p>
          <p className="text-sm text-slate-600">Silmeden önce onay istenir.</p>
        </div>
        <Button variant="secondary" className="text-red-700" onClick={() => setConfirmOpen(true)}>
          <Trash2 /> Sil
        </Button>
      </Card>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => confirmDelete(transaction)}
        pending={deleting}
        title="Bu kayıt silinsin mi?"
        confirmLabel="Evet, sil"
      >
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <span className="font-medium text-slate-900">{transaction.title}</span> ·{' '}
          <Money amount={transaction.amount} type={transaction.type} /> · {formatDateTR(transaction.date)}
        </p>
      </ConfirmDialog>
    </div>
  );
}
