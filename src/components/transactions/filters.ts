// İşlem listesi filtreleri. Adres çubuğunda tutulur (ör. /islemler/?tur=gider&donem=bu-ay),
// böylece düzenleme sonrası geri dönünce aynı filtreler korunur.
import { TYPE_SLUGS, typeFromSlug, type TransactionType } from '@/lib/constants';
import { isValidISODate, monthBoundsISO, shiftMonth } from '@/lib/dates';

export type Period = 'tumu' | 'bu-ay' | 'gecen-ay' | 'bu-yil' | 'ozel';

export const PERIOD_OPTIONS: ReadonlyArray<{ value: Period; label: string }> = [
  { value: 'tumu', label: 'Tümü' },
  { value: 'bu-ay', label: 'Bu ay' },
  { value: 'gecen-ay', label: 'Geçen ay' },
  { value: 'bu-yil', label: 'Bu yıl' },
  { value: 'ozel', label: 'Tarih aralığı' },
];

export type ListFilters = {
  type: TransactionType | null;
  categoryId: string;
  personId: string;
  period: Period;
  from: string;
  to: string;
  q: string;
  page: number;
};

export function parseListFilters(params: URLSearchParams): ListFilters {
  const donem = params.get('donem');
  const period = PERIOD_OPTIONS.some((o) => o.value === donem) ? (donem as Period) : 'tumu';
  const from = params.get('bas') ?? '';
  const to = params.get('bit') ?? '';
  const page = Number(params.get('sayfa') ?? '1');
  return {
    type: typeFromSlug(params.get('tur')),
    categoryId: params.get('kategori') ?? '',
    personId: params.get('kisi') ?? '',
    period,
    from: isValidISODate(from) ? from : '',
    to: isValidISODate(to) ? to : '',
    q: params.get('ara') ?? '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function listFiltersToQuery(f: ListFilters): string {
  const p = new URLSearchParams();
  if (f.type) p.set('tur', TYPE_SLUGS[f.type]);
  if (f.categoryId) p.set('kategori', f.categoryId);
  if (f.personId) p.set('kisi', f.personId);
  if (f.period !== 'tumu') p.set('donem', f.period);
  if (f.period === 'ozel') {
    if (f.from) p.set('bas', f.from);
    if (f.to) p.set('bit', f.to);
  }
  if (f.q.trim()) p.set('ara', f.q.trim());
  if (f.page > 1) p.set('sayfa', String(f.page));
  const query = p.toString();
  return query ? `?${query}` : '';
}

/** Seçilen döneme göre tarih aralığı (iki uç dahil) */
export function periodRange(f: ListFilters, today: string): { from: string | null; to: string | null } {
  const ym = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  switch (f.period) {
    case 'bu-ay':
      return monthBoundsISO(ym);
    case 'gecen-ay':
      return monthBoundsISO(shiftMonth(ym, -1));
    case 'bu-yil':
      return { from: `${ym.year}-01-01`, to: `${ym.year}-12-31` };
    case 'ozel':
      return { from: f.from || null, to: f.to || null };
    default:
      return { from: null, to: null };
  }
}

export function hasActiveFilters(f: ListFilters): boolean {
  return Boolean(f.type || f.categoryId || f.personId || f.period !== 'tumu' || f.q.trim());
}
