// Tarih yardımcıları
//
// İşlem tarihleri "gün" olarak tutulur: saat bilgisi yoktur ve veritabanında
// UTC gece yarısı (ör. 2026-12-30T00:00:00.000Z) olarak saklanır. Böylece saat
// dilimi farkları yüzünden tarih bir gün kaymaz. Ekranda her zaman GG.AA.YYYY
// biçimi kullanılır. "Bugün" her zaman Türkiye saatine göre hesaplanır.

export const APP_TIME_ZONE = 'Europe/Istanbul';

export const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

export const MONTHS_SHORT_TR = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
] as const;

export const WEEKDAYS_TR = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

/** month: 1-12 */
export type YearMonth = { year: number; month: number };

const pad = (n: number) => String(n).padStart(2, '0');

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "YYYY-MM-DD" biçiminde ve takvimde gerçekten var olan bir gün mü? */
export function isValidISODate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

/** "2026-12-30" -> Date (UTC gece yarısı) */
export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Date (UTC gece yarısı) -> "2026-12-30" */
export function dateToISO(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Date veya "YYYY-MM-DD" -> "30.12.2026" */
export function formatDateTR(value: Date | string): string {
  const iso = typeof value === 'string' ? value.slice(0, 10) : dateToISO(value);
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/** "30.12.2026" (veya 30/12/2026, 30-12-2026) -> "2026-12-30"; geçersizse null */
export function parseTRDate(value: string): string | null {
  const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(value.trim());
  if (!m) return null;
  const iso = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return isValidISODate(iso) ? iso : null;
}

/** Türkiye saatine göre bugünün tarihi: "YYYY-MM-DD" */
export function todayISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function currentYearMonth(now: Date = new Date()): YearMonth {
  const [year, month] = todayISO(now).split('-').map(Number);
  return { year, month };
}

export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta;
  const y = Math.floor(index / 12);
  return { year: y, month: index - y * 12 + 1 };
}

/** Ay aralığı (ISO): from dahil, to hariç. Ör. Aralık 2026 -> 2026-12-01 .. 2027-01-01 */
export function monthRangeISO(ym: YearMonth): { from: string; to: string } {
  return { from: `${monthKey(ym)}-01`, to: `${monthKey(shiftMonth(ym, 1))}-01` };
}

/** Yıl aralığı (ISO): from dahil, to hariç */
export function yearRangeISO(year: number): { from: string; to: string } {
  return { from: `${year}-01-01`, to: `${year + 1}-01-01` };
}

/** {2026, 12} -> "2026-12" */
export function monthKey({ year, month }: YearMonth): string {
  return `${year}-${pad(month)}`;
}

/** "2026-12" -> {2026, 12}; geçersizse null */
export function parseMonthKey(value: string | null | undefined): YearMonth | null {
  const m = /^(\d{4})-(\d{2})$/.exec(value ?? '');
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12 || year < 1900 || year > 2200) return null;
  return { year, month };
}

/** {2026, 12} -> "Aralık 2026" */
export function monthLabel({ year, month }: YearMonth): string {
  return `${MONTHS_TR[month - 1]} ${year}`;
}

/** {2026, 12} -> "Ara 2026" */
export function monthShortLabel({ year, month }: YearMonth): string {
  return `${MONTHS_SHORT_TR[month - 1]} ${year}`;
}

export function addDaysISO(iso: string, days: number): string {
  const d = isoToDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return dateToISO(d);
}

/** "2026-12-30" -> "Çarşamba" */
export function weekdayTR(iso: string): string {
  return WEEKDAYS_TR[isoToDate(iso).getUTCDay()];
}

/** Ayın ilk ve son günü (ISO) */
export function monthBoundsISO(ym: YearMonth): { from: string; to: string } {
  return {
    from: `${ym.year}-${pad(ym.month)}-01`,
    to: `${ym.year}-${pad(ym.month)}-${pad(daysInMonth(ym.year, ym.month))}`,
  };
}

/** ISO zaman damgası → "30.12.2026 14:05" (Türkiye saatiyle) */
export function formatDateTimeTR(iso: string): string {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const time = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(
    date,
  );
  return `${formatDateTR(day)} ${time}`;
}
