// Rapor hesaplamaları. Tüm toplamlar gerçek kayıtlardan, kuruş hassasiyetinde
// (tam sayı) hesaplanır; tahmin ya da örnek veri yoktur.
import type { TransactionType } from '@/lib/constants';
import {
  MONTHS_SHORT_TR,
  daysInMonth,
  monthBoundsISO,
  monthKey,
  monthLabel,
  shiftMonth,
  type YearMonth,
} from '@/lib/dates';
import { compareTR } from '@/lib/text';
import { db, notDeleted, type CategoryRecord, type PersonRecord, type TransactionRecord } from './db';
import {
  activeTransactions,
  compareTransactions,
  decorateTransaction,
  loadLookups,
  type TransactionItem,
} from './transactions';

export type Totals = { income: number; expense: number; balance: number; count: number };

export function sumTotals(rows: readonly TransactionRecord[]): Totals {
  let income = 0;
  let expense = 0;
  for (const t of rows) {
    if (t.type === 'INCOME') income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, balance: income - expense, count: rows.length };
}

/** "2026-12-30" -> {2026, 12} */
export function yearMonthOf(iso: string): YearMonth {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}

function inMonth(rows: readonly TransactionRecord[], ym: YearMonth): TransactionRecord[] {
  const key = `${monthKey(ym)}-`;
  return rows.filter((t) => t.date.startsWith(key));
}

/** Oran: (yeni - eski) / |eski|. Eski değer 0 ise hesaplanamaz (null). */
export function changeRatio(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

export type MonthPoint = {
  key: string;
  year: number;
  month: number;
  label: string;
  fullLabel: string;
  income: number;
  expense: number;
  balance: number;
};

export function monthlySeries(rows: readonly TransactionRecord[], first: YearMonth, count: number): MonthPoint[] {
  const sums = new Map<string, { income: number; expense: number }>();
  for (const t of rows) {
    const key = t.date.slice(0, 7);
    const s = sums.get(key) ?? { income: 0, expense: 0 };
    if (t.type === 'INCOME') s.income += t.amount;
    else s.expense += t.amount;
    sums.set(key, s);
  }
  return Array.from({ length: count }, (_, i) => {
    const ym = shiftMonth(first, i);
    const key = monthKey(ym);
    const s = sums.get(key) ?? { income: 0, expense: 0 };
    return {
      key,
      year: ym.year,
      month: ym.month,
      label: MONTHS_SHORT_TR[ym.month - 1],
      fullLabel: monthLabel(ym),
      income: s.income,
      expense: s.expense,
      balance: s.income - s.expense,
    };
  });
}

export type CategoryShare = {
  categoryId: string;
  name: string;
  icon: string;
  amount: number;
  count: number;
  /** Toplam içindeki pay (0-1) */
  share: number;
};

export function categoryShares(
  rows: readonly TransactionRecord[],
  type: TransactionType,
  categories: Map<string, CategoryRecord>,
): CategoryShare[] {
  const sums = new Map<string, { amount: number; count: number }>();
  let total = 0;
  for (const t of rows) {
    if (t.type !== type) continue;
    const s = sums.get(t.categoryId) ?? { amount: 0, count: 0 };
    s.amount += t.amount;
    s.count += 1;
    total += t.amount;
    sums.set(t.categoryId, s);
  }
  return Array.from(sums, ([categoryId, s]) => {
    const category = categories.get(categoryId);
    return {
      categoryId,
      name: category?.name ?? 'Bilinmeyen kategori',
      icon: category?.icon ?? 'tag',
      amount: s.amount,
      count: s.count,
      share: total > 0 ? s.amount / total : 0,
    };
  }).sort((a, b) => b.amount - a.amount || compareTR(a.name, b.name));
}

export type CategoryComparison = CategoryShare & { previous: number };

/** Bu dönemin kategori toplamlarına bir önceki dönemin tutarını ekler */
export function withPrevious(current: CategoryShare[], previous: CategoryShare[]): CategoryComparison[] {
  const previousById = new Map(previous.map((p) => [p.categoryId, p.amount]));
  const rows: CategoryComparison[] = current.map((c) => ({ ...c, previous: previousById.get(c.categoryId) ?? 0 }));
  for (const p of previous) {
    if (!current.some((c) => c.categoryId === p.categoryId)) {
      rows.push({ ...p, amount: 0, count: 0, share: 0, previous: p.amount });
    }
  }
  return rows;
}

export type DayPoint = { day: number; iso: string; amount: number };

export function dailySeries(rows: readonly TransactionRecord[], ym: YearMonth, type: TransactionType): DayPoint[] {
  const key = monthKey(ym);
  const sums = new Array<number>(daysInMonth(ym.year, ym.month)).fill(0);
  for (const t of rows) {
    if (t.type !== type || !t.date.startsWith(`${key}-`)) continue;
    sums[Number(t.date.slice(8, 10)) - 1] += t.amount;
  }
  return sums.map((amount, i) => ({ day: i + 1, iso: `${key}-${String(i + 1).padStart(2, '0')}`, amount }));
}

export type PersonTotals = { personId: string | null; name: string; income: number; expense: number };

export function personTotals(rows: readonly TransactionRecord[], people: Map<string, PersonRecord>): PersonTotals[] {
  const sums = new Map<string, PersonTotals>();
  for (const t of rows) {
    const key = t.personId ?? '';
    const row = sums.get(key) ?? {
      personId: t.personId,
      name: (t.personId && people.get(t.personId)?.name) || 'Belirtilmemiş',
      income: 0,
      expense: 0,
    };
    if (t.type === 'INCOME') row.income += t.amount;
    else row.expense += t.amount;
    sums.set(key, row);
  }
  return [...sums.values()].sort(
    (a, b) => b.expense + b.income - (a.expense + a.income) || compareTR(a.name, b.name),
  );
}

// ---------------------------------------------------------------------------
// Ekranların kullandığı hazır veri setleri

export type DashboardData = {
  ym: YearMonth;
  totals: Totals;
  month: Totals;
  monthly: MonthPoint[];
  categoriesMonth: CategoryShare[];
  categoriesAll: CategoryShare[];
  recent: TransactionItem[];
};

export async function loadDashboard(today: string): Promise<DashboardData> {
  const ym = yearMonthOf(today);
  const [rows, lookups] = await Promise.all([activeTransactions(), loadLookups()]);
  const monthRows = inMonth(rows, ym);
  return {
    ym,
    totals: sumTotals(rows),
    month: sumTotals(monthRows),
    monthly: monthlySeries(rows, shiftMonth(ym, -5), 6),
    categoriesMonth: categoryShares(monthRows, 'EXPENSE', lookups.categories),
    categoriesAll: categoryShares(rows, 'EXPENSE', lookups.categories),
    recent: [...rows]
      .sort(compareTransactions)
      .slice(0, 10)
      .map((t) => decorateTransaction(t, lookups)),
  };
}

/** Bu ayın gelir/gider toplamı (hızlı giriş ekranı için) */
export async function loadMonthTotals(today: string): Promise<Totals> {
  const { from, to } = monthBoundsISO(yearMonthOf(today));
  return sumTotals(await activeTransactions({ from, to }));
}

export type MonthReport = {
  ym: YearMonth;
  prevYm: YearMonth;
  current: Totals;
  previous: Totals;
  daily: DayPoint[];
  /** Günlük ortalama gider (kuruş) */
  dailyAverage: number;
  /** Ortalamanın hesaplandığı gün sayısı (içinde bulunulan ayda bugüne kadar) */
  averageDays: number;
  expenseCategories: CategoryComparison[];
  incomeCategories: CategoryComparison[];
  people: PersonTotals[];
};

export async function loadMonthReport(ym: YearMonth, today: string): Promise<MonthReport> {
  const prevYm = shiftMonth(ym, -1);
  const [rows, lookups] = await Promise.all([
    activeTransactions({ from: monthBoundsISO(prevYm).from, to: monthBoundsISO(ym).to }),
    loadLookups(),
  ]);
  const currentRows = inMonth(rows, ym);
  const previousRows = inMonth(rows, prevYm);
  const current = sumTotals(currentRows);
  const daily = dailySeries(currentRows, ym, 'EXPENSE');

  const now = yearMonthOf(today);
  const monthIndex = ym.year * 12 + ym.month;
  const nowIndex = now.year * 12 + now.month;
  const averageDays = monthIndex === nowIndex ? Number(today.slice(8, 10)) : monthIndex > nowIndex ? 0 : daily.length;

  return {
    ym,
    prevYm,
    current,
    previous: sumTotals(previousRows),
    daily,
    dailyAverage: averageDays > 0 ? Math.round(current.expense / averageDays) : 0,
    averageDays,
    expenseCategories: withPrevious(
      categoryShares(currentRows, 'EXPENSE', lookups.categories),
      categoryShares(previousRows, 'EXPENSE', lookups.categories),
    ),
    incomeCategories: withPrevious(
      categoryShares(currentRows, 'INCOME', lookups.categories),
      categoryShares(previousRows, 'INCOME', lookups.categories),
    ),
    people: personTotals(currentRows, lookups.people),
  };
}

export type YearReport = {
  year: number;
  totals: Totals;
  previous: Totals;
  monthly: MonthPoint[];
  expenseCategories: CategoryShare[];
  incomeCategories: CategoryShare[];
};

export async function loadYearReport(year: number): Promise<YearReport> {
  const [rows, lookups] = await Promise.all([
    activeTransactions({ from: `${year - 1}-01-01`, to: `${year}-12-31` }),
    loadLookups(),
  ]);
  const yearRows = rows.filter((t) => t.date.startsWith(`${year}-`));
  const previousRows = rows.filter((t) => t.date.startsWith(`${year - 1}-`));
  return {
    year,
    totals: sumTotals(yearRows),
    previous: sumTotals(previousRows),
    monthly: monthlySeries(yearRows, { year, month: 1 }, 12),
    expenseCategories: categoryShares(yearRows, 'EXPENSE', lookups.categories),
    incomeCategories: categoryShares(yearRows, 'INCOME', lookups.categories),
  };
}

/** Raporlarda seçilebilecek yıllar (yeniden eskiye) */
export async function loadAvailableYears(today: string): Promise<number[]> {
  const [first, last] = await Promise.all([
    db.transactions.orderBy('date').filter(notDeleted).first(),
    db.transactions.orderBy('date').reverse().filter(notDeleted).first(),
  ]);
  const current = Number(today.slice(0, 4));
  const min = Math.min(current, first ? Number(first.date.slice(0, 4)) : current);
  const max = Math.max(current, last ? Number(last.date.slice(0, 4)) : current);
  const years: number[] = [];
  for (let y = max; y >= min; y--) years.push(y);
  return years;
}
