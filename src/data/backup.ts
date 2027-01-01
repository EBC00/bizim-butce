// Yedekleme, geri yükleme ve iki cihazın verilerini birleştirme
//
// Yedek dosyası düz bir JSON dosyasıdır. Silinen kayıtlar da ("deletedAt" işaretli)
// dosyaya girer; böylece eşinin telefonundaki verilerle birleştirirken bir tarafta
// silinen kayıt diğer tarafta da silinir. PIN özeti yedeğe girmez: her cihaz kendi
// PIN'ini kullanır.
import { z } from 'zod';
import { MAX_AMOUNT_KURUS } from '@/lib/constants';
import { APP_TIME_ZONE, isValidISODate } from '@/lib/dates';
import { normalizeForSearch } from '@/lib/text';
import { ensureDefaultCategories } from './categories';
import { db, notDeleted, nowISO, type CategoryRecord, type PersonRecord, type TransactionRecord } from './db';
import { ServiceError } from './errors';
import { updateMeta } from './settings-store';
import { buildSearchText } from './transactions';

const BACKUP_APP = 'bizim-butce';
const BACKUP_FORMAT = 1;

const idSchema = z.string().min(1).max(100);
const timeSchema = z.string().min(10).max(40);
const syncShape = { createdAt: timeSchema, updatedAt: timeSchema, deletedAt: timeSchema.nullable() };
const typeSchema = z.enum(['INCOME', 'EXPENSE']);

const personSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(100),
  isActive: z.boolean(),
  sortOrder: z.number(),
  ...syncShape,
});

const categorySchema = z.object({
  id: idSchema,
  type: typeSchema,
  name: z.string().min(1).max(100),
  icon: z.string().max(40),
  isActive: z.boolean(),
  isDefault: z.boolean(),
  sortOrder: z.number(),
  ...syncShape,
});

const transactionSchema = z.object({
  id: idSchema,
  type: typeSchema,
  title: z.string().min(1).max(200),
  amount: z.number().int().positive().max(MAX_AMOUNT_KURUS),
  date: z.string().refine((value) => isValidISODate(value)),
  categoryId: idSchema,
  personId: idSchema.nullable(),
  paymentMethod: z.enum(['CASH', 'CREDIT_CARD', 'DEBIT_CARD', 'TRANSFER', 'OTHER']).nullable(),
  description: z.string().max(1000).nullable(),
  ...syncShape,
});

const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  format: z.literal(BACKUP_FORMAT),
  exportedAt: timeSchema,
  data: z.object({
    people: z.array(personSchema),
    categories: z.array(categorySchema),
    transactions: z.array(transactionSchema),
  }),
});

export type BackupFile = z.infer<typeof backupSchema>;
type BackupTransaction = BackupFile['data']['transactions'][number];

export type BackupSummary = { exportedAt: string; people: number; categories: number; transactions: number };

export async function buildBackup(): Promise<BackupFile> {
  const [people, categories, transactions] = await Promise.all([
    db.people.toArray(),
    db.categories.toArray(),
    db.transactions.toArray(),
  ]);
  return { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: nowISO(), data: { people, categories, transactions } };
}

export function summarizeBackup(backup: BackupFile): BackupSummary {
  return {
    exportedAt: backup.exportedAt,
    people: backup.data.people.filter(notDeleted).length,
    categories: backup.data.categories.filter(notDeleted).length,
    transactions: backup.data.transactions.filter(notDeleted).length,
  };
}

/** bizim-butce-yedek_2026-12-30_14-05.json (Türkiye saatiyle) */
export function backupFileName(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '00';
  return `bizim-butce-yedek_${get('year')}-${get('month')}-${get('day')}_${get('hour')}-${get('minute')}.json`;
}

function backupBlob(backup: BackupFile): Blob {
  return new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
}

/**
 * Yedeği dosya olarak indirir. Tarayıcı izinleri için doğrudan bir tıklamanın
 * içinde (beklemeden) çağrılmalıdır; bu yüzden yedek önceden hazırlanır.
 */
export function downloadBackupFile(backup: BackupFile): string {
  const name = backupFileName();
  const url = URL.createObjectURL(backupBlob(backup));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  void updateMeta({ lastBackupAt: nowISO() });
  return name;
}

/** Bu cihaz dosya paylaşımını (WhatsApp, AirDrop, Dosyalar...) destekliyor mu? */
export function canShareFiles(): boolean {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') return false;
    const probe = new File(['{}'], 'yedek.json', { type: 'application/json' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/** Paylaşım menüsünü açar. Doğrudan bir tıklamanın içinde çağrılmalıdır. */
export async function shareBackupFile(backup: BackupFile): Promise<'shared' | 'cancelled'> {
  const file = new File([backupBlob(backup)], backupFileName(), { type: 'application/json' });
  try {
    await navigator.share({ files: [file], title: 'Bizim Bütçe yedeği' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    throw error;
  }
  await updateMeta({ lastBackupAt: nowISO() });
  return 'shared';
}

/** Seçilen dosyayı okur ve doğrular. Sorun varsa anlaşılır bir hata verir. */
export async function readBackupFile(file: File): Promise<BackupFile> {
  if (file.size > 50 * 1024 * 1024) {
    throw new ServiceError('Dosya çok büyük. Doğru yedek dosyasını seçtiğinizden emin olun.');
  }
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw new ServiceError('Dosya okunamadı. Bizim Bütçe yedek dosyası (.json) seçin.');
  }
  return parseBackup(json);
}

export function parseBackup(json: unknown): BackupFile {
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) {
    const app = json && typeof json === 'object' ? (json as { app?: unknown }).app : undefined;
    if (app !== BACKUP_APP) throw new ServiceError('Bu dosya bir Bizim Bütçe yedeği değil.');
    throw new ServiceError('Yedek dosyası bozuk ya da eksik. Başka bir yedek dosyası deneyin.');
  }
  const backup = parsed.data;
  const categoryIds = new Set(backup.data.categories.map((c) => c.id));
  const personIds = new Set(backup.data.people.map((p) => p.id));
  const inconsistent = backup.data.transactions.some(
    (t) => !categoryIds.has(t.categoryId) || (t.personId !== null && !personIds.has(t.personId)),
  );
  if (inconsistent) {
    throw new ServiceError('Yedek dosyası tutarsız: bazı işlemlerin kategorisi ya da kişisi eksik.');
  }
  return backup;
}

/** Aynı kimlik birden fazla kez geçerse en son değiştirileni tutar */
function latestById<T extends { id: string; updatedAt: string }>(rows: readonly T[]): T[] {
  const map = new Map<string, T>();
  for (const row of rows) {
    const existing = map.get(row.id);
    if (!existing || row.updatedAt > existing.updatedAt) map.set(row.id, row);
  }
  return [...map.values()];
}

function toTransactionRecord(t: BackupTransaction): TransactionRecord {
  return { ...t, searchText: buildSearchText(t) };
}

/**
 * Tüm kayıtları yedektekilerle değiştirir (PIN ve ayarlar korunur).
 * people, categories ve transactions tablolarını kapsayan açık bir işlem içinde çağrılmalı.
 */
export async function replaceAllDataInTransaction(backup: BackupFile): Promise<void> {
  await db.people.clear();
  await db.categories.clear();
  await db.transactions.clear();
  await db.people.bulkAdd(latestById(backup.data.people));
  await db.categories.bulkAdd(latestById(backup.data.categories));
  await db.transactions.bulkAdd(latestById(backup.data.transactions).map(toTransactionRecord));
  await ensureDefaultCategories();
}

export async function restoreFromBackup(backup: BackupFile): Promise<void> {
  await db.transaction('rw', [db.people, db.categories, db.transactions], () =>
    replaceAllDataInTransaction(backup),
  );
  await updateMeta({ lastRestoreAt: nowISO() });
}

export type MergeResult = {
  transactionsAdded: number;
  transactionsUpdated: number;
  peopleAdded: number;
  categoriesAdded: number;
};

/**
 * Başka bir cihazın (ör. eşinin telefonu) yedeğini bu cihazdaki verilerle birleştirir.
 *  - Aynı isimli kişiler ve aynı tür + isimdeki kategoriler tek kayıt sayılır.
 *  - Aynı işlem iki tarafta da varsa en son değiştirilen kazanır (silme dahil).
 */
export async function mergeBackup(backup: BackupFile): Promise<MergeResult> {
  const result: MergeResult = { transactionsAdded: 0, transactionsUpdated: 0, peopleAdded: 0, categoriesAdded: 0 };

  await db.transaction('rw', [db.people, db.categories, db.transactions], async () => {
    // 1) Kişiler
    const localPeople = await db.people.toArray();
    const peopleById = new Map<string, PersonRecord>(localPeople.map((p) => [p.id, p]));
    const peopleByName = new Map<string, PersonRecord>(
      localPeople.filter(notDeleted).map((p) => [normalizeForSearch(p.name), p]),
    );
    const personMap = new Map<string, string>();
    for (const incoming of latestById(backup.data.people)) {
      const local = peopleById.get(incoming.id);
      if (local) {
        personMap.set(incoming.id, local.id);
        if (incoming.updatedAt > local.updatedAt) await db.people.put(incoming);
        continue;
      }
      const sameName = incoming.deletedAt ? undefined : peopleByName.get(normalizeForSearch(incoming.name));
      if (sameName) {
        personMap.set(incoming.id, sameName.id);
        continue;
      }
      await db.people.add(incoming);
      personMap.set(incoming.id, incoming.id);
      if (!incoming.deletedAt) {
        peopleByName.set(normalizeForSearch(incoming.name), incoming);
        result.peopleAdded += 1;
      }
    }

    // 2) Kategoriler
    const localCategories = await db.categories.toArray();
    const categoriesById = new Map<string, CategoryRecord>(localCategories.map((c) => [c.id, c]));
    const categoryKey = (c: { type: string; name: string }) => `${c.type}|${normalizeForSearch(c.name)}`;
    const categoriesByName = new Map<string, CategoryRecord>(
      localCategories.filter(notDeleted).map((c) => [categoryKey(c), c]),
    );
    const categoryMap = new Map<string, string>();
    for (const incoming of latestById(backup.data.categories)) {
      const local = categoriesById.get(incoming.id);
      if (local) {
        categoryMap.set(incoming.id, local.id);
        if (incoming.updatedAt > local.updatedAt) await db.categories.put(incoming);
        continue;
      }
      const sameName = incoming.deletedAt ? undefined : categoriesByName.get(categoryKey(incoming));
      if (sameName) {
        categoryMap.set(incoming.id, sameName.id);
        continue;
      }
      await db.categories.add(incoming);
      categoryMap.set(incoming.id, incoming.id);
      if (!incoming.deletedAt) {
        categoriesByName.set(categoryKey(incoming), incoming);
        result.categoriesAdded += 1;
      }
    }

    // 3) İşlemler
    const localTransactions = new Map((await db.transactions.toArray()).map((t) => [t.id, t]));
    for (const incoming of latestById(backup.data.transactions)) {
      const record = toTransactionRecord({
        ...incoming,
        categoryId: categoryMap.get(incoming.categoryId) ?? incoming.categoryId,
        personId: incoming.personId ? (personMap.get(incoming.personId) ?? incoming.personId) : null,
      });
      const local = localTransactions.get(incoming.id);
      if (!local) {
        await db.transactions.add(record);
        if (!record.deletedAt) result.transactionsAdded += 1;
      } else if (incoming.updatedAt > local.updatedAt) {
        await db.transactions.put(record);
        result.transactionsUpdated += 1;
      }
    }
  });

  await updateMeta({ lastMergeAt: nowISO() });
  return result;
}
