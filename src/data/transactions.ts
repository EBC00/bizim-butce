// İşlem (gelir/gider) servisi
import { PAGE_SIZE, paymentMethodLabel, type TransactionType } from '@/lib/constants';
import { kurusToInput } from '@/lib/money';
import { normalizeForSearch } from '@/lib/text';
import type { ValidTransactionInput } from '@/lib/validation';
import {
  db,
  newId,
  notDeleted,
  nowISO,
  type CategoryRecord,
  type PersonRecord,
  type TransactionRecord,
} from './db';
import { ServiceError } from './errors';

export type TransactionItem = TransactionRecord & {
  categoryName: string;
  categoryIcon: string;
  personName: string | null;
};

export type TransactionFilters = {
  type?: TransactionType | null;
  categoryId?: string | null;
  personId?: string | null;
  /** Başlangıç günü (dahil), "YYYY-MM-DD" */
  from?: string | null;
  /** Bitiş günü (dahil), "YYYY-MM-DD" */
  to?: string | null;
  /** Arama metni */
  q?: string | null;
};

export type Lookups = {
  categories: Map<string, CategoryRecord>;
  people: Map<string, PersonRecord>;
};

/** Arama metni: ad, açıklama ve tutar ("1.250,50" ve "1250,50" yazımları) */
export function buildSearchText(input: { title: string; description: string | null; amount: number }): string {
  const amount = kurusToInput(input.amount);
  return normalizeForSearch(`${input.title} ${input.description ?? ''} ${amount} ${amount.replace(/\./g, '')}`);
}

export async function loadLookups(): Promise<Lookups> {
  const [categories, people] = await Promise.all([db.categories.toArray(), db.people.toArray()]);
  return {
    categories: new Map(categories.map((c) => [c.id, c])),
    people: new Map(people.map((p) => [p.id, p])),
  };
}

export function decorateTransaction(t: TransactionRecord, lookups: Lookups): TransactionItem {
  const category = lookups.categories.get(t.categoryId);
  const person = t.personId ? lookups.people.get(t.personId) : undefined;
  return {
    ...t,
    categoryName: category?.name ?? 'Bilinmeyen kategori',
    categoryIcon: category?.icon ?? 'tag',
    personName: person?.name ?? null,
  };
}

/** Yeniden eskiye: önce işlem tarihi, aynı günse eklenme zamanı */
export function compareTransactions(a: TransactionRecord, b: TransactionRecord): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/** Silinmemiş işlemler; isteğe bağlı tarih aralığı (iki uç dahil) */
export async function activeTransactions(
  range: { from?: string | null; to?: string | null } = {},
): Promise<TransactionRecord[]> {
  const { from, to } = range;
  if (from && to && from > to) return [];
  const table = db.transactions;
  const collection =
    from && to
      ? table.where('date').between(from, to, true, true)
      : from
        ? table.where('date').aboveOrEqual(from)
        : to
          ? table.where('date').belowOrEqual(to)
          : table.toCollection();
  return (await collection.toArray()).filter(notDeleted);
}

export async function queryTransactions(filters: TransactionFilters = {}): Promise<TransactionItem[]> {
  const [rows, lookups] = await Promise.all([activeTransactions(filters), loadLookups()]);
  const terms = filters.q ? normalizeForSearch(filters.q).split(' ').filter(Boolean) : [];
  return rows
    .filter(
      (t) =>
        (!filters.type || t.type === filters.type) &&
        (!filters.categoryId || t.categoryId === filters.categoryId) &&
        (!filters.personId || t.personId === filters.personId),
    )
    .map((t) => decorateTransaction(t, lookups))
    .filter((t) => {
      if (terms.length === 0) return true;
      const haystack = [
        t.searchText,
        normalizeForSearch(t.categoryName),
        normalizeForSearch(t.personName ?? ''),
        normalizeForSearch(paymentMethodLabel(t.paymentMethod)),
      ].join(' ');
      return terms.every((term) => haystack.includes(term));
    })
    .sort(compareTransactions);
}

export type TransactionPage = {
  items: TransactionItem[];
  total: number;
  page: number;
  pageCount: number;
  income: number;
  expense: number;
};

export async function listTransactions(
  filters: TransactionFilters,
  page = 1,
  pageSize = PAGE_SIZE,
): Promise<TransactionPage> {
  const all = await queryTransactions(filters);
  let income = 0;
  let expense = 0;
  for (const t of all) {
    if (t.type === 'INCOME') income += t.amount;
    else expense += t.amount;
  }
  const pageCount = Math.max(1, Math.ceil(all.length / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  return {
    items: all.slice((current - 1) * pageSize, current * pageSize),
    total: all.length,
    page: current,
    pageCount,
    income,
    expense,
  };
}

/** En son eklenen kayıtlar (eklenme zamanına göre) */
export async function recentlyAdded(limit = 5): Promise<TransactionItem[]> {
  const [rows, lookups] = await Promise.all([activeTransactions(), loadLookups()]);
  return rows
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .slice(0, limit)
    .map((t) => decorateTransaction(t, lookups));
}

export async function getTransaction(id: string): Promise<TransactionItem | null> {
  const t = await db.transactions.get(id);
  if (!t || t.deletedAt) return null;
  return decorateTransaction(t, await loadLookups());
}

async function assertReferences(input: ValidTransactionInput) {
  const category = await db.categories.get(input.categoryId);
  if (!category || category.deletedAt) throw new ServiceError('Seçilen kategori bulunamadı.', 'categoryId');
  if (category.type !== input.type) {
    throw new ServiceError('Seçilen kategori bu işlem türüne ait değil.', 'categoryId');
  }
  const person = await db.people.get(input.personId);
  if (!person || person.deletedAt) throw new ServiceError('Seçilen kişi bulunamadı.', 'personId');
}

function toFields(input: ValidTransactionInput) {
  return {
    type: input.type,
    title: input.title,
    amount: input.amount,
    date: input.date,
    categoryId: input.categoryId,
    personId: input.personId,
    paymentMethod: input.type === 'EXPENSE' ? input.paymentMethod : null,
    description: input.description,
    searchText: buildSearchText(input),
  };
}

export async function createTransaction(input: ValidTransactionInput): Promise<string> {
  const id = newId();
  await db.transaction('rw', [db.transactions, db.categories, db.people], async () => {
    await assertReferences(input);
    const now = nowISO();
    await db.transactions.add({ id, ...toFields(input), createdAt: now, updatedAt: now, deletedAt: null });
  });
  return id;
}

export async function updateTransaction(id: string, input: ValidTransactionInput): Promise<void> {
  await db.transaction('rw', [db.transactions, db.categories, db.people], async () => {
    const existing = await db.transactions.get(id);
    if (!existing || existing.deletedAt) throw new ServiceError('İşlem bulunamadı. Silinmiş olabilir.');
    await assertReferences(input);
    await db.transactions.update(id, { ...toFields(input), updatedAt: nowISO() });
  });
}

export async function deleteTransaction(id: string): Promise<void> {
  await db.transaction('rw', db.transactions, async () => {
    const existing = await db.transactions.get(id);
    if (!existing || existing.deletedAt) throw new ServiceError('İşlem bulunamadı. Zaten silinmiş olabilir.');
    const now = nowISO();
    await db.transactions.update(id, { deletedAt: now, updatedAt: now });
  });
}

/** Silme işlemini geri alır */
export async function restoreTransaction(id: string): Promise<void> {
  await db.transaction('rw', [db.transactions, db.categories], async () => {
    const existing = await db.transactions.get(id);
    if (!existing) throw new ServiceError('İşlem bulunamadı.');
    const category = await db.categories.get(existing.categoryId);
    if (!category || category.deletedAt) {
      throw new ServiceError('Kategorisi silindiği için işlem geri getirilemedi.');
    }
    await db.transactions.update(id, { deletedAt: null, updatedAt: nowISO() });
  });
}
