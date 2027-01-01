// Form doğrulama kuralları. Tarayıcıda ön kontrol için, sunucuda ise her
// işlemde ZORUNLU olarak çalıştırılır (sunucu tarayıcıya asla güvenmez).
import { z } from 'zod';
import {
  MAX_AMOUNT_KURUS,
  PIN_MAX_LENGTH,
  PIN_MIN_LENGTH,
  isPaymentMethod,
  type PaymentMethod,
  type TransactionType,
} from './constants';
import { isValidISODate } from './dates';
import { parseAmountToKurus } from './money';

export const PIN_RULE_TEXT = `PIN ${PIN_MIN_LENGTH}-${PIN_MAX_LENGTH} haneli olmalı ve sadece rakamlardan oluşmalı.`;

export function isValidPin(pin: unknown): pin is string {
  return (
    typeof pin === 'string' &&
    new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(pin)
  );
}

export function validateName(value: unknown, label: string, max = 40): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) return `${label} boş olamaz.`;
  if (value.trim().length > max) return `${label} en fazla ${max} karakter olabilir.`;
  return null;
}

/** Formdan gelen ham değerler */
export type TransactionFormInput = {
  type: TransactionType;
  title: string;
  /** Kullanıcının yazdığı tutar, ör. "1.250,50" */
  amount: string;
  /** "YYYY-MM-DD" */
  date: string;
  categoryId: string;
  personId: string;
  paymentMethod: string;
  description: string;
};

/** Doğrulanmış, veritabanına yazılmaya hazır değerler */
export type ValidTransactionInput = {
  type: TransactionType;
  title: string;
  /** kuruş */
  amount: number;
  date: string;
  categoryId: string;
  personId: string;
  paymentMethod: PaymentMethod | null;
  description: string | null;
};

export type TransactionFieldErrors = Partial<Record<keyof TransactionFormInput, string>>;

const rawTransactionSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  title: z.string(),
  amount: z.string(),
  date: z.string(),
  categoryId: z.string(),
  personId: z.string(),
  paymentMethod: z.string(),
  description: z.string(),
});

export function validateTransactionInput(
  input: unknown,
): { ok: true; data: ValidTransactionInput } | { ok: false; fieldErrors: TransactionFieldErrors } {
  const parsed = rawTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: { title: 'Form bilgileri okunamadı. Sayfayı yenileyin.' } };
  }
  const v = parsed.data;
  const errors: TransactionFieldErrors = {};
  const isIncome = v.type === 'INCOME';

  const title = v.title.trim();
  if (!title) errors.title = isIncome ? 'Gelir adı zorunludur.' : 'Harcama adı zorunludur.';
  else if (title.length > 120) errors.title = 'En fazla 120 karakter yazabilirsiniz.';

  const amount = parseAmountToKurus(v.amount);
  if (v.amount.trim() === '') errors.amount = 'Tutar zorunludur.';
  else if (amount === null) errors.amount = 'Geçerli bir tutar girin (ör. 1.250,50).';
  else if (amount <= 0) errors.amount = 'Tutar sıfırdan büyük olmalı.';
  else if (amount > MAX_AMOUNT_KURUS) errors.amount = 'Tek işlemde en fazla 10.000.000 TL girilebilir.';

  if (!isValidISODate(v.date)) errors.date = 'Geçerli bir tarih girin (GG.AA.YYYY).';

  if (!v.categoryId) errors.categoryId = 'Bir kategori seçin.';
  if (!v.personId) {
    errors.personId = isIncome ? 'Geliri alan kişiyi seçin.' : 'Harcamayı yapan kişiyi seçin.';
  }

  let paymentMethod: PaymentMethod | null = null;
  if (!isIncome) {
    if (isPaymentMethod(v.paymentMethod)) paymentMethod = v.paymentMethod;
    else errors.paymentMethod = 'Ödeme yöntemini seçin.';
  }

  const description = v.description.trim();
  if (description.length > 500) errors.description = 'Açıklama en fazla 500 karakter olabilir.';

  if (Object.keys(errors).length > 0 || amount === null) return { ok: false, fieldErrors: errors };

  return {
    ok: true,
    data: {
      type: v.type,
      title,
      amount,
      date: v.date,
      categoryId: v.categoryId,
      personId: v.personId,
      paymentMethod,
      description: description || null,
    },
  };
}
