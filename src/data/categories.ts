// Kategori servisi
import { DEFAULT_CATEGORIES, OTHER_CATEGORY_NAME, type TransactionType } from '@/lib/constants';
import { compareTR, normalizeForSearch } from '@/lib/text';
import { db, newId, notDeleted, nowISO, type CategoryRecord } from './db';
import { ServiceError } from './errors';

export type CategoryItem = {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  transactionCount: number;
};

/**
 * Varsayılan kategorilerin kimlikleri her cihazda aynıdır (ör. "v-gider-kira").
 * Böylece iki cihazın verileri birleştirilirken kategoriler çift görünmez.
 */
export function defaultCategoryId(type: TransactionType, name: string): string {
  const slug = normalizeForSearch(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `v-${type === 'INCOME' ? 'gelir' : 'gider'}-${slug}`;
}

/** Hiç kategori yoksa varsayılan kategorileri oluşturur (demo veri değildir) */
export async function ensureDefaultCategories(): Promise<void> {
  const count = await db.categories.filter(notDeleted).count();
  if (count > 0) return;
  // Eski tarih: başka cihazla birleştirirken orada yapılan değişiklikler (ad, gizleme) kazanır
  const now = '2000-01-01T00:00:00.000Z';
  await db.categories.bulkPut(
    DEFAULT_CATEGORIES.map((c, index) => ({
      id: defaultCategoryId(c.type, c.name),
      type: c.type,
      name: c.name,
      icon: c.icon,
      isActive: true,
      isDefault: true,
      sortOrder: index,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })),
  );
}

function sortCategories(a: CategoryRecord, b: CategoryRecord): number {
  if (a.type !== b.type) return a.type === 'INCOME' ? -1 : 1;
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  return compareTR(a.name, b.name);
}

export async function listCategories(
  options: { type?: TransactionType; includeInactive?: boolean; withCounts?: boolean } = {},
): Promise<CategoryItem[]> {
  const categories = (await db.categories.toArray())
    .filter(notDeleted)
    .filter((c) => (!options.type || c.type === options.type) && (options.includeInactive || c.isActive))
    .sort(sortCategories);

  const counts = new Map<string, number>();
  if (options.withCounts) {
    await db.transactions.filter(notDeleted).each((t) => {
      counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
    });
  }

  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    icon: c.icon,
    isActive: c.isActive,
    isDefault: c.isDefault,
    sortOrder: c.sortOrder,
    transactionCount: counts.get(c.id) ?? 0,
  }));
}

async function assertUniqueName(type: TransactionType, name: string, exceptId?: string) {
  const normalized = normalizeForSearch(name);
  const clash = await db.categories
    .where('type')
    .equals(type)
    .filter((c) => notDeleted(c) && c.id !== exceptId && normalizeForSearch(c.name) === normalized)
    .first();
  if (clash) throw new ServiceError('Bu isimde bir kategori zaten var.', 'name');
}

async function getExisting(id: string): Promise<CategoryRecord> {
  const existing = await db.categories.get(id);
  if (!existing || existing.deletedAt) throw new ServiceError('Kategori bulunamadı.');
  return existing;
}

async function otherActiveCount(type: TransactionType, exceptId: string): Promise<number> {
  return db.categories
    .where('type')
    .equals(type)
    .filter((c) => notDeleted(c) && c.isActive && c.id !== exceptId)
    .count();
}

export async function createCategory(input: { type: TransactionType; name: string; icon: string }) {
  await db.transaction('rw', db.categories, async () => {
    await assertUniqueName(input.type, input.name);
    const sameType = (await db.categories.where('type').equals(input.type).toArray()).filter(notDeleted);
    const maxOrder = sameType.reduce((max, c) => Math.max(max, c.sortOrder), 0);
    const now = nowISO();
    // Yeni kategori "Diğer"in önüne eklenir; "Diğer" listenin sonunda kalır.
    const other = sameType.find((c) => c.name === OTHER_CATEGORY_NAME);
    let sortOrder = maxOrder + 1;
    if (other && other.sortOrder === maxOrder) {
      sortOrder = maxOrder;
      await db.categories.update(other.id, { sortOrder: maxOrder + 1, updatedAt: now });
    }
    await db.categories.add({
      id: newId(),
      type: input.type,
      name: input.name,
      icon: input.icon,
      isActive: true,
      isDefault: false,
      sortOrder,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  });
}

export async function updateCategory(id: string, input: { name: string; icon: string }) {
  await db.transaction('rw', db.categories, async () => {
    const existing = await getExisting(id);
    await assertUniqueName(existing.type, input.name, id);
    await db.categories.update(id, { name: input.name, icon: input.icon, updatedAt: nowISO() });
  });
}

export async function setCategoryActive(id: string, isActive: boolean) {
  await db.transaction('rw', db.categories, async () => {
    const existing = await getExisting(id);
    if (!isActive && (await otherActiveCount(existing.type, id)) === 0) {
      throw new ServiceError('Bu türde en az bir aktif kategori kalmalı.');
    }
    await db.categories.update(id, { isActive, updatedAt: nowISO() });
  });
}

export async function deleteCategory(id: string) {
  await db.transaction('rw', [db.categories, db.transactions], async () => {
    const existing = await getExisting(id);
    const count = await db.transactions
      .where('categoryId')
      .equals(id)
      .filter(notDeleted)
      .count();
    if (count > 0) {
      throw new ServiceError(
        `Bu kategoride ${count} işlem var, bu yüzden silinemez. Bunun yerine kategoriyi gizleyebilirsiniz.`,
      );
    }
    if ((await otherActiveCount(existing.type, id)) === 0) {
      throw new ServiceError('Bu türde en az bir aktif kategori kalmalı.');
    }
    const now = nowISO();
    await db.categories.update(id, { deletedAt: now, updatedAt: now });
  });
}
