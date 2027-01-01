// Linki açan kişinin cihazı: yayınlanan kayıtları indirir, çözer ve salt okunur gösterir.
import { parseBackup, replaceAllDataInTransaction } from './backup';
import { db, nowISO } from './db';
import { ServiceError } from './errors';
import { readPublic } from './github';
import { decryptJson } from './share-crypto';
import { viewerLink } from './viewer-mode';

const VIEWER_KEY = 'viewer';

export type ViewerMeta = { linkKey: string; publishedAt: string; checkedAt: string };

/** Bu link için daha önce indirilmiş kayıt yoksa null */
export async function getViewerMeta(): Promise<ViewerMeta | null> {
  const meta = (await db.settings.get(VIEWER_KEY))?.value as ViewerMeta | undefined;
  return meta && meta.linkKey === viewerLink?.key ? meta : null;
}

const tables = [db.people, db.categories, db.transactions, db.settings];

async function clearViewerData(): Promise<void> {
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map((table) => table.clear()));
  });
}

export async function refreshViewer(): Promise<void> {
  const link = viewerLink;
  if (!link) return;
  try {
    const text = await readPublic(link);
    if (text === null) throw new ServiceError('Bu paylaşım kapatılmış.', 'link');
    const backup = parseBackup(await decryptJson(text, link.key));
    await db.transaction('rw', tables, async () => {
      const current = await getViewerMeta();
      const meta = { linkKey: link.key, publishedAt: backup.exportedAt, checkedAt: nowISO() };
      // Yedek adres eski sürümü verebilir; yenisinin üzerine yazma
      if (current && current.publishedAt > backup.exportedAt) return;
      if (current?.publishedAt !== backup.exportedAt) await replaceAllDataInTransaction(backup);
      await db.settings.put({ key: VIEWER_KEY, value: meta });
    });
  } catch (error) {
    // Link iptal edildiyse bu cihazdaki kopya da silinir
    if (error instanceof ServiceError && error.field === 'link') await clearViewerData();
    throw error;
  }
}
