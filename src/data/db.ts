// Tarayıcı veritabanı (IndexedDB, Dexie ile)
//
// GitHub Pages yalnızca statik dosya sunar; bu yüzden veriler her cihazın kendi
// tarayıcısındaki kalıcı veritabanında tutulur. Bilgisayar/telefon kapatılıp
// açıldığında kayıtlar kaybolmaz (tarayıcı verileri silinmediği sürece).
//
// Uygulama bu tablolara doğrudan değil, src/data içindeki servis fonksiyonları
// üzerinden erişir. İleride merkezi bir veritabanına (ör. PostgreSQL/Supabase)
// geçerken sadece bu klasördeki servisler değiştirilir; ekranlar aynı kalır.
//
// Silinen kayıtlar hemen yok edilmez, "deletedAt" ile işaretlenir. Böylece iki
// cihaz arasında dosya ile birleştirme yapılırken silme işlemleri de taşınır.
import Dexie, { type EntityTable } from 'dexie';
import type { PaymentMethod, TransactionType } from '@/lib/constants';
import { isViewer } from './viewer-mode';

type SyncFields = {
  /** ISO zaman damgası */
  createdAt: string;
  updatedAt: string;
  /** Silindiyse ISO zaman damgası, değilse null */
  deletedAt: string | null;
};

export type PersonRecord = SyncFields & {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
};

export type CategoryRecord = SyncFields & {
  id: string;
  type: TransactionType;
  name: string;
  icon: string;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
};

export type TransactionRecord = SyncFields & {
  id: string;
  type: TransactionType;
  title: string;
  /** Kuruş cinsinden tam sayı (1 TL = 100) */
  amount: number;
  /** "YYYY-MM-DD" */
  date: string;
  categoryId: string;
  personId: string | null;
  paymentMethod: PaymentMethod | null;
  description: string | null;
  /** Türkçe karakterlerden arındırılmış arama metni */
  searchText: string;
};

export type SettingRecord = { key: string; value: unknown };

class BudgetDatabase extends Dexie {
  people!: EntityTable<PersonRecord, 'id'>;
  categories!: EntityTable<CategoryRecord, 'id'>;
  transactions!: EntityTable<TransactionRecord, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;

  constructor() {
    super(isViewer ? 'bizim-butce-izleme' : 'bizim-butce');
    this.version(1).stores({
      people: 'id, sortOrder',
      categories: 'id, type, sortOrder',
      transactions: 'id, date, type, categoryId, personId',
      settings: 'key',
    });
  }
}

export const db = new BudgetDatabase();

export const notDeleted = <T extends { deletedAt: string | null }>(row: T) => !row.deletedAt;

export function nowISO(): string {
  return new Date().toISOString();
}

/** Benzersiz kimlik üretir (HTTPS olmayan adreslerde de çalışır) */
export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    try {
      return c.randomUUID();
    } catch {
      // güvenli olmayan bağlamda randomUUID kullanılamaz; aşağıdaki yönteme düş
    }
  }
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
