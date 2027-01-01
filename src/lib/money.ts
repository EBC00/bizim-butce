// Para yardımcıları
//
// Tutarlar veritabanında KURUŞ cinsinden tam sayı olarak tutulur (1 TL = 100).
// Bu sayede 0,1 + 0,2 gibi kayan nokta hataları oluşmaz; tüm toplamlar kesindir.
// Ekranda Türk biçimi kullanılır: 1.234,56 TL

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export type FormatOptions = {
  /** "+" işaretini pozitiflerde de göster */
  showPlus?: boolean;
  /** "TL" ekini gösterme */
  noSuffix?: boolean;
};

/** 123456 -> "1.234,56 TL" */
export function formatTL(kurus: number, options: FormatOptions = {}): string {
  const value = Math.round(kurus);
  const negative = value < 0;
  const abs = Math.abs(value);
  const lira = Math.floor(abs / 100);
  const k = abs % 100;
  const body = `${groupThousands(String(lira))},${String(k).padStart(2, '0')}`;
  const sign = negative ? '-' : options.showPlus && value > 0 ? '+' : '';
  return `${sign}${body}${options.noSuffix ? '' : ' TL'}`;
}

/** Kuruşsuz yuvarlanmış gösterim (grafik etiketleri için): 1234567 -> "12.346 TL" */
export function formatTLShort(kurus: number): string {
  return `${groupThousands(String(Math.round(kurus / 100)))} TL`;
}

function oneDecimal(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return String(rounded).replace('.', ',');
}

/**
 * Bir grafik ekseni için tek tip etiket biçimi döndürür.
 * Eksen 10.000 TL'ye ulaşıyorsa tüm etiketler kısaltılır (12,5 B / 1,2 Mn),
 * ulaşmıyorsa tam yazılır (0 / 2.500 / 5.000).
 */
export function axisTickFormatter(maxAbsKurus: number): (kurus: number) => string {
  const maxLira = Math.abs(maxAbsKurus) / 100;
  if (maxLira >= 1_000_000) return (k) => (k === 0 ? '0' : `${oneDecimal(k / 100 / 1_000_000)} Mn`);
  if (maxLira >= 10_000) return (k) => (k === 0 ? '0' : `${oneDecimal(k / 100 / 1_000)} B`);
  return (k) => groupThousands(String(Math.round(k / 100)));
}

/** Yüzde: 0.1234 -> "%12,3" */
export function formatPercent(ratio: number, digits = 1): string {
  if (!Number.isFinite(ratio)) return '—';
  const value = (ratio * 100).toFixed(digits).replace('.', ',');
  return `%${value}`;
}

/** Düzenleme formu için: 125050 -> "1.250,50" */
export function kurusToInput(kurus: number): string {
  return formatTL(kurus, { noSuffix: true });
}

/**
 * Kullanıcının yazdığı tutarı kuruşa çevirir. Geçersizse null döner.
 *
 * Kabul edilen örnekler:
 *   "1500"      -> 150000
 *   "1.500"     -> 150000   (nokta binlik ayırıcı)
 *   "1.500,75"  -> 150075
 *   "1500,5"    -> 150050
 *   "15.50"     -> 1550     (tek nokta + 1-2 hane = ondalık)
 *   "₺ 2.000"   -> 200000
 */
export function parseAmountToKurus(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  let s = raw.trim().replace(/\s+/g, '');
  s = s.replace(/^₺/, '').replace(/(₺|tl)$/i, '');
  if (!s || !/^[0-9.,]+$/.test(s)) return null;

  let intPart: string;
  let fracPart = '';
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');

  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      // 1.234,56
      intPart = s.slice(0, lastComma).replace(/\./g, '');
      fracPart = s.slice(lastComma + 1);
      if (intPart.includes(',')) return null;
    } else {
      // 1,234.56
      intPart = s.slice(0, lastDot).replace(/,/g, '');
      fracPart = s.slice(lastDot + 1);
      if (intPart.includes('.')) return null;
    }
  } else if (lastComma >= 0) {
    const parts = s.split(',');
    if (parts.length !== 2) return null;
    [intPart, fracPart] = parts;
  } else if (lastDot >= 0) {
    const parts = s.split('.');
    if (parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2) {
      [intPart, fracPart] = parts;
    } else if (parts.slice(1).every((p) => p.length === 3) && parts[0].length > 0) {
      intPart = parts.join('');
    } else {
      return null;
    }
  } else {
    intPart = s;
  }

  if (intPart === '') intPart = '0';
  if (!/^\d+$/.test(intPart)) return null;
  if (fracPart !== '' && !/^\d{1,2}$/.test(fracPart)) return null;

  const kurus = Number(intPart) * 100 + Number((fracPart + '00').slice(0, 2));
  if (!Number.isSafeInteger(kurus)) return null;
  return kurus;
}
