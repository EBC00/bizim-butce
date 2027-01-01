// Kişiler (hane üyeleri) servisi
import { compareTR, normalizeForSearch } from '@/lib/text';
import { db, newId, notDeleted, nowISO, type PersonRecord } from './db';
import { ServiceError } from './errors';

export type PersonItem = {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  transactionCount: number;
};

export async function listPeople(
  options: { includeInactive?: boolean; withCounts?: boolean } = {},
): Promise<PersonItem[]> {
  const people = (await db.people.toArray())
    .filter(notDeleted)
    .filter((p) => options.includeInactive || p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || compareTR(a.name, b.name));

  const counts = new Map<string, number>();
  if (options.withCounts) {
    await db.transactions.filter(notDeleted).each((t) => {
      if (t.personId) counts.set(t.personId, (counts.get(t.personId) ?? 0) + 1);
    });
  }

  return people.map((p) => ({
    id: p.id,
    name: p.name,
    isActive: p.isActive,
    sortOrder: p.sortOrder,
    transactionCount: counts.get(p.id) ?? 0,
  }));
}

async function assertUniqueName(name: string, exceptId?: string) {
  const normalized = normalizeForSearch(name);
  const clash = await db.people
    .filter((p) => notDeleted(p) && p.id !== exceptId && normalizeForSearch(p.name) === normalized)
    .first();
  if (clash) throw new ServiceError('Bu isimde bir kişi zaten var.', 'name');
}

async function getExisting(id: string): Promise<PersonRecord> {
  const existing = await db.people.get(id);
  if (!existing || existing.deletedAt) throw new ServiceError('Kişi bulunamadı.');
  return existing;
}

async function otherActiveCount(exceptId: string): Promise<number> {
  return db.people.filter((p) => notDeleted(p) && p.isActive && p.id !== exceptId).count();
}

export async function createPerson(name: string) {
  await db.transaction('rw', db.people, async () => {
    await assertUniqueName(name);
    const all = (await db.people.toArray()).filter(notDeleted);
    const maxOrder = all.reduce((max, p) => Math.max(max, p.sortOrder), 0);
    const now = nowISO();
    await db.people.add({
      id: newId(),
      name,
      isActive: true,
      sortOrder: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  });
}

export async function renamePerson(id: string, name: string) {
  await db.transaction('rw', db.people, async () => {
    await getExisting(id);
    await assertUniqueName(name, id);
    await db.people.update(id, { name, updatedAt: nowISO() });
  });
}

export async function setPersonActive(id: string, isActive: boolean) {
  await db.transaction('rw', db.people, async () => {
    await getExisting(id);
    if (!isActive && (await otherActiveCount(id)) === 0) {
      throw new ServiceError('En az bir aktif kişi kalmalı.');
    }
    await db.people.update(id, { isActive, updatedAt: nowISO() });
  });
}

export async function deletePerson(id: string) {
  await db.transaction('rw', [db.people, db.transactions], async () => {
    await getExisting(id);
    const count = await db.transactions.where('personId').equals(id).filter(notDeleted).count();
    if (count > 0) {
      throw new ServiceError(
        `Bu kişiye ait ${count} işlem var, bu yüzden silinemez. Bunun yerine "Pasif yap" seçeneğini kullanabilirsiniz.`,
      );
    }
    if ((await otherActiveCount(id)) === 0) throw new ServiceError('En az bir aktif kişi kalmalı.');
    const now = nowISO();
    await db.people.update(id, { deletedAt: now, updatedAt: now });
  });
}
