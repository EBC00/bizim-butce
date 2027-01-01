// Uygulama genelinde kullanılan sabitler (sunucu ve tarayıcıda ortak)

export const APP_NAME = 'Bizim Bütçe';

export const TRANSACTION_TYPES = ['INCOME', 'EXPENSE'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TYPE_LABELS: Record<TransactionType, string> = {
  INCOME: 'Gelir',
  EXPENSE: 'Gider',
};

/** Adreslerde (URL) kullanılan Türkçe karşılıklar */
export const TYPE_SLUGS: Record<TransactionType, 'gelir' | 'gider'> = {
  INCOME: 'gelir',
  EXPENSE: 'gider',
};

export function typeFromSlug(slug: string | null | undefined): TransactionType | null {
  if (slug === 'gelir') return 'INCOME';
  if (slug === 'gider') return 'EXPENSE';
  return null;
}

export function isTransactionType(value: unknown): value is TransactionType {
  return value === 'INCOME' || value === 'EXPENSE';
}

export const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Nakit' },
  { value: 'CREDIT_CARD', label: 'Kredi kartı' },
  { value: 'DEBIT_CARD', label: 'Banka kartı' },
  { value: 'TRANSFER', label: 'Havale / EFT' },
  { value: 'OTHER', label: 'Diğer' },
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]['value'];

export const PAYMENT_METHOD_VALUES: readonly string[] = PAYMENT_METHODS.map((m) => m.value);

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === 'string' && PAYMENT_METHOD_VALUES.includes(value);
}

export function paymentMethodLabel(value: string | null | undefined): string {
  return PAYMENT_METHODS.find((m) => m.value === value)?.label ?? '';
}

/** İlk kurulumda oluşturulan varsayılan kategoriler (demo veri değildir) */
export const DEFAULT_CATEGORIES: ReadonlyArray<{
  type: TransactionType;
  name: string;
  icon: string;
}> = [
  { type: 'INCOME', name: 'Maaş', icon: 'briefcase' },
  { type: 'INCOME', name: 'Ek gelir', icon: 'hand-coins' },
  { type: 'INCOME', name: 'Prim', icon: 'award' },
  { type: 'INCOME', name: 'Kira geliri', icon: 'building' },
  { type: 'INCOME', name: 'Yatırım geliri', icon: 'trending-up' },
  { type: 'INCOME', name: 'Diğer', icon: 'ellipsis' },
  { type: 'EXPENSE', name: 'Market / Bakkal', icon: 'shopping-cart' },
  { type: 'EXPENSE', name: 'Kira', icon: 'house' },
  { type: 'EXPENSE', name: 'Elektrik', icon: 'zap' },
  { type: 'EXPENSE', name: 'Su', icon: 'droplet' },
  { type: 'EXPENSE', name: 'Doğalgaz', icon: 'flame' },
  { type: 'EXPENSE', name: 'İnternet / Telefon', icon: 'wifi' },
  { type: 'EXPENSE', name: 'Akaryakıt', icon: 'fuel' },
  { type: 'EXPENSE', name: 'Restoran / Kafe', icon: 'utensils' },
  { type: 'EXPENSE', name: 'Sağlık', icon: 'heart-pulse' },
  { type: 'EXPENSE', name: 'Giyim', icon: 'shirt' },
  { type: 'EXPENSE', name: 'Ev ihtiyaçları', icon: 'sofa' },
  { type: 'EXPENSE', name: 'Eğlence', icon: 'ticket' },
  { type: 'EXPENSE', name: 'Tatil', icon: 'plane' },
  { type: 'EXPENSE', name: 'Abonelikler', icon: 'repeat' },
  { type: 'EXPENSE', name: 'Eğitim', icon: 'graduation-cap' },
  { type: 'EXPENSE', name: 'Araç giderleri', icon: 'car' },
  { type: 'EXPENSE', name: 'Diğer', icon: 'ellipsis' },
];

export const OTHER_CATEGORY_NAME = 'Diğer';

export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 8;

/** Tek işlemde en yüksek tutar: 10.000.000 TL (kuruş cinsinden) */
export const MAX_AMOUNT_KURUS = 1_000_000_000;

/** İşlem listesinde sayfa başına kayıt */
export const PAGE_SIZE = 25;

/** Admin oturumu süresi (saat) */
export const ADMIN_SESSION_HOURS = 8;

/** Üst üste yanlış PIN sınırı ve kilit süresi */
export const MAX_PIN_ATTEMPTS = 5;
export const PIN_LOCK_MINUTES = 5;

/** "Bu cihazda hatırla" seçilirse yönetici oturumunun süresi (gün) */
export const ADMIN_REMEMBER_DAYS = 90;
