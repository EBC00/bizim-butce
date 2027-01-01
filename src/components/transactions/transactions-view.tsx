'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight, Plus, ReceiptText, Search, SearchX, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAdmin } from '@/components/admin/admin-provider';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/ui/modal';
import { EmptyState, Money, PageHeader, Skeleton, signedTL } from '@/components/ui/misc';
import { listCategories } from '@/data/categories';
import { isViewer } from '@/data/viewer-mode';
import { errorMessage } from '@/data/errors';
import { listPeople } from '@/data/people';
import { deleteTransaction, listTransactions, restoreTransaction, type TransactionItem } from '@/data/transactions';
import { useToday } from '@/lib/client';
import { TYPE_SLUGS, typeFromSlug } from '@/lib/constants';
import { formatDateTR } from '@/lib/dates';
import { formatTL } from '@/lib/money';
import { DateFilterInput } from './date-field';
import {
  PERIOD_OPTIONS,
  hasActiveFilters,
  listFiltersToQuery,
  parseListFilters,
  periodRange,
  type ListFilters,
  type Period,
} from './filters';
import { TransactionList, TransactionTable } from './transaction-list';

export function TransactionsView() {
  const uid = useId();
  const params = useSearchParams();
  const router = useRouter();
  const today = useToday();
  const { isAdmin } = useAdmin();
  const filters = useMemo(() => parseListFilters(new URLSearchParams(params.toString())), [params]);
  const range = periodRange(filters, today);

  const [search, setSearch] = useState(filters.q);
  const searchTimer = useRef<number | undefined>(undefined);
  const [toDelete, setToDelete] = useState<TransactionItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const options = useLiveQuery(async () => {
    const [categories, people] = await Promise.all([
      listCategories({ includeInactive: true }),
      listPeople({ includeInactive: true }),
    ]);
    return { categories, people };
  }, []);

  const result = useLiveQuery(
    () =>
      listTransactions(
        {
          type: filters.type,
          categoryId: filters.categoryId || null,
          personId: filters.personId || null,
          from: range.from,
          to: range.to,
          q: filters.q,
        },
        filters.page,
      ),
    [filters.type, filters.categoryId, filters.personId, range.from, range.to, filters.q, filters.page],
  );

  function apply(patch: Partial<ListFilters>) {
    const next: ListFilters = { ...filters, page: 1, ...patch };
    router.replace(`/islemler/${listFiltersToQuery(next)}`, { scroll: false });
  }

  function onSearchChange(value: string) {
    setSearch(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => apply({ q: value }), 300);
  }

  function clearFilters() {
    window.clearTimeout(searchTimer.current);
    setSearch('');
    router.replace('/islemler/', { scroll: false });
  }

  function goToPage(page: number) {
    router.replace(`/islemler/${listFiltersToQuery({ ...filters, page })}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const target = toDelete;
    setDeleting(true);
    try {
      await deleteTransaction(target.id);
      setToDelete(null);
      toast.success('Kayıt silindi.', {
        action: {
          label: 'Geri al',
          onClick: () => {
            restoreTransaction(target.id)
              .then(() => toast('Kayıt geri getirildi.'))
              .catch((error: unknown) => toast.error(errorMessage(error)));
          },
        },
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  const categories = options?.categories ?? [];
  const visibleCategories = filters.type ? categories.filter((c) => c.type === filters.type) : categories;
  const filtersOn = hasActiveFilters(filters);

  return (
    <div>
      <PageHeader
        title="İşlemler"
        description="Tüm gelir ve giderler, en yeniden eskiye."
        actions={
          !isViewer && <>
            <ButtonLink href="/islemler/yeni/?tur=gelir" variant="secondary" size="sm">
              <Plus /> Gelir
            </ButtonLink>
            <ButtonLink href="/islemler/yeni/?tur=gider" size="sm">
              <Plus /> Gider
            </ButtonLink>
          </>
        }
      />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="relative col-span-2 lg:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input
              type="search"
              aria-label="İşlemlerde ara"
              placeholder="Ara: ad, açıklama, kategori, kişi, tutar…"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-10"
            />
          </div>
          <Field label="Tür" htmlFor={`${uid}-type`}>
            <Select
              id={`${uid}-type`}
              value={filters.type ? TYPE_SLUGS[filters.type] : ''}
              onChange={(e) => apply({ type: typeFromSlug(e.target.value), categoryId: '' })}
            >
              <option value="">Tümü</option>
              <option value="gelir">Gelir</option>
              <option value="gider">Gider</option>
            </Select>
          </Field>
          <Field label="Dönem" htmlFor={`${uid}-period`}>
            <Select
              id={`${uid}-period`}
              value={filters.period}
              onChange={(e) => apply({ period: e.target.value as Period })}
            >
              {PERIOD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Kategori" htmlFor={`${uid}-category`}>
            <Select
              id={`${uid}-category`}
              value={filters.categoryId}
              onChange={(e) => apply({ categoryId: e.target.value })}
            >
              <option value="">Tümü</option>
              {(['INCOME', 'EXPENSE'] as const).map((type) => {
                const group = visibleCategories.filter((c) => c.type === type);
                if (group.length === 0) return null;
                return (
                  <optgroup key={type} label={type === 'INCOME' ? 'Gelir' : 'Gider'}>
                    {group.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.isActive ? '' : ' (gizli)'}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </Select>
          </Field>
          <Field label="Kişi" htmlFor={`${uid}-person`}>
            <Select id={`${uid}-person`} value={filters.personId} onChange={(e) => apply({ personId: e.target.value })}>
              <option value="">Herkes</option>
              {options?.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.isActive ? '' : ' (pasif)'}
                </option>
              ))}
            </Select>
          </Field>
          {filters.period === 'ozel' && (
            <>
              <Field label="Başlangıç" htmlFor={`${uid}-from`}>
                <DateFilterInput
                  key={`from-${filters.from}`}
                  id={`${uid}-from`}
                  label="Başlangıç tarihi"
                  value={filters.from}
                  onChange={(iso) => apply({ from: iso })}
                />
              </Field>
              <Field label="Bitiş" htmlFor={`${uid}-to`}>
                <DateFilterInput
                  key={`to-${filters.to}`}
                  id={`${uid}-to`}
                  label="Bitiş tarihi"
                  value={filters.to}
                  onChange={(iso) => apply({ to: iso })}
                />
              </Field>
            </>
          )}
        </div>
        {filtersOn && (
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X /> Filtreleri temizle
            </Button>
          </div>
        )}
      </Card>

      {!result ? (
        <Skeleton className="h-96" />
      ) : result.total === 0 ? (
        <Card>
          {filtersOn ? (
            <EmptyState
              icon={SearchX}
              title="Bu filtrelere uyan kayıt yok"
              description="Filtreleri değiştir ya da temizle."
              action={
                <Button variant="secondary" onClick={clearFilters}>
                  Filtreleri temizle
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={ReceiptText}
              title="Henüz kayıt yok"
              description={isViewer ? 'Kayıt girildiğinde burada görünecek.' : 'İlk gelir ya da giderini ekleyerek başla.'}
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
          )}
        </Card>
      ) : (
        <>
          <p className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600">
            <span>
              <strong className="font-semibold text-slate-900">{result.total}</strong> kayıt
            </span>
            <span>
              Gelir <Money amount={result.income} type="INCOME" className="font-medium" />
            </span>
            <span>
              Gider <Money amount={result.expense} type="EXPENSE" className="font-medium" />
            </span>
            <span>
              Fark <strong className="font-semibold tabular-nums text-slate-900">{signedTL(result.income - result.expense)}</strong>
            </span>
          </p>
          <Card padding="none" className="overflow-hidden">
            <div className="hidden md:block">
              <TransactionTable items={result.items} editable={isAdmin} onDelete={setToDelete} />
            </div>
            <div className="px-4 md:hidden">
              <TransactionList items={result.items} editable={isAdmin} />
            </div>
          </Card>
          {result.pageCount > 1 && (
            <nav aria-label="Sayfalar" className="mt-4 flex items-center justify-between gap-3">
              <Button variant="secondary" size="sm" disabled={result.page <= 1} onClick={() => goToPage(result.page - 1)}>
                <ChevronLeft /> Önceki
              </Button>
              <span className="text-sm text-slate-600">
                Sayfa {result.page} / {result.pageCount}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={result.page >= result.pageCount}
                onClick={() => goToPage(result.page + 1)}
              >
                Sonraki <ChevronRight />
              </Button>
            </nav>
          )}
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        pending={deleting}
        title="Bu kayıt silinsin mi?"
        confirmLabel="Evet, sil"
      >
        {toDelete && (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <span className="font-medium text-slate-900">{toDelete.title}</span> ·{' '}
            <Money amount={toDelete.amount} type={toDelete.type} /> · {formatDateTR(toDelete.date)}
          </p>
        )}
      </ConfirmDialog>
      <span className="sr-only" aria-live="polite">
        {result ? `${result.total} kayıt, toplam gider ${formatTL(result.expense)}` : ''}
      </span>
    </div>
  );
}
