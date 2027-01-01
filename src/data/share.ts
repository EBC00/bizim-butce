// Yönetici cihazı: kayıtları şifreleyip yayınlar.
//
// Her değişiklikten sonra GitHub'daki dosya güncellenir. Dosyayı bu arada başka bir
// yönetici cihazı değiştirdiyse önce onun kayıtları birleştirilir, sonra yazılır.
// GitHub anahtarı yalnızca bu cihazda durur; linke ve yedeğe girmez.
import { buildBackup, mergeBackup, parseBackup, type BackupFile } from './backup';
import { db, nowISO } from './db';
import { errorMessage, ServiceError } from './errors';
import { checkRepo, deleteRemote, getRemoteBlob, getRemoteSha, putRemote } from './github';
import { decryptJson, encryptJson, newShareKey, sha256 } from './share-crypto';
import { BASE_PATH, isValidRepo, isViewer, parseShareLink } from './viewer-mode';

const SHARE_KEY = 'share';

export type ShareSettings = {
  owner: string;
  repo: string;
  token: string;
  key: string;
  remoteSha: string | null;
  lastHash: string | null;
  publishedAt: string | null;
  lastError: string | null;
};

export async function getShare(): Promise<ShareSettings | null> {
  return ((await db.settings.get(SHARE_KEY))?.value as ShareSettings | undefined) ?? null;
}

const putShare = (value: ShareSettings) => db.settings.put({ key: SHARE_KEY, value });

/** Paylaşım bu arada kapatıldıysa ya da link değiştiyse yazmaz */
async function patchShare(key: string, patch: Partial<ShareSettings>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await getShare();
    if (current?.key === key) await putShare({ ...current, ...patch });
  });
}

/** Site github.io'dan açıldıysa depo adresten bulunur: "sahip/depo" */
export function detectRepo(): string {
  const host = window.location.hostname;
  if (!host.endsWith('.github.io')) return '';
  return `${host.slice(0, -'.github.io'.length)}/${BASE_PATH.slice(1) || host}`;
}

/** Silinen kayıtların içeriği yayına girmez; yalnızca silindiği bilgisi gider */
async function buildSnapshot(): Promise<BackupFile> {
  const backup = await buildBackup();
  const transactions = backup.data.transactions.map((t) =>
    t.deletedAt ? { ...t, title: 'Silindi', amount: 1, description: null, searchText: '' } : t,
  );
  return { ...backup, data: { ...backup.data, transactions } };
}

function exclusive<T>(task: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks;
  return locks ? (locks.request('bizim-butce-yayin', task) as Promise<T>) : task();
}

/** Son durumu döndürür. Ayar henüz kayıtlı değilse (ilk yayın) veritabanına yazmaz. */
async function syncNow(start: ShareSettings): Promise<ShareSettings> {
  const { lastHash } = start;
  let { remoteSha } = start;
  for (let attempt = 0; attempt < 4; attempt++) {
    const sha = await getRemoteSha(start);
    if (sha && sha !== remoteSha) {
      await mergeBackup(parseBackup(await decryptJson(await getRemoteBlob(start, sha), start.key)));
      await patchShare(start.key, { remoteSha: sha });
    }
    remoteSha = sha;
    const snapshot = await buildSnapshot();
    const hash = await sha256(JSON.stringify(snapshot.data));
    if (sha && hash === lastHash) {
      await patchShare(start.key, { lastError: null });
      return { ...start, remoteSha, lastHash, lastError: null };
    }
    const written = await putRemote(start, await encryptJson(snapshot, start.key), sha);
    if (written) {
      const done = { remoteSha: written, lastHash: hash, publishedAt: nowISO(), lastError: null };
      await patchShare(start.key, done);
      return { ...start, ...done };
    }
  }
  throw new ServiceError('Kayıtlar başka bir cihazda da değişiyor. Birazdan yeniden denenecek.');
}

/** Yayını günceller; hata olursa ayarlara yazar. Başarılıysa true. */
export async function syncShare(): Promise<boolean> {
  if (isViewer) return false;
  return exclusive(async () => {
    const share = await getShare();
    if (!share) return false;
    try {
      await syncNow(share);
      return true;
    } catch (error) {
      await patchShare(share.key, { lastError: errorMessage(error) });
      return false;
    }
  });
}

/** Paylaşımı açar. existingLink verilirse o linkteki kayıtlarla birleşir. */
export async function startShare(input: { repo: string; token: string; existingLink: string }): Promise<void> {
  const [owner = '', repo = '', ...rest] = input.repo.trim().split('/');
  if (rest.length > 0 || !isValidRepo(owner, repo)) {
    throw new ServiceError('Depoyu “kullanıcı-adı/depo-adı” biçiminde yaz.', 'repo');
  }
  const token = input.token.trim();
  if (!/^[A-Za-z0-9_]{20,}$/.test(token)) throw new ServiceError('GitHub anahtarını yapıştır.', 'token');
  const existing = input.existingLink.trim() ? parseShareLink(input.existingLink) : null;
  if (input.existingLink.trim() && !existing) throw new ServiceError('Link eksik ya da hatalı.', 'link');
  if (existing && `${existing.owner}/${existing.repo}`.toLowerCase() !== `${owner}/${repo}`.toLowerCase()) {
    throw new ServiceError('Bu link başka bir depoya ait.', 'link');
  }

  const access = { owner, repo, token };
  await checkRepo(access);
  const sha = await getRemoteSha(access);
  if (sha && !existing) {
    throw new ServiceError('Bu depoda zaten bir paylaşım var. Mevcut linki aşağıya yapıştır.', 'link');
  }
  // Link yanlışsa hiçbir ayar kaydedilmeden burada durur
  if (sha && existing) await decryptJson(await getRemoteBlob(access, sha), existing.key);

  await exclusive(async () => {
    const published = await syncNow({
      ...access,
      key: existing?.key ?? newShareKey(),
      remoteSha: null,
      lastHash: null,
      publishedAt: null,
      lastError: null,
    });
    await putShare(published);
  });
}

export async function changeShareToken(token: string): Promise<void> {
  const share = await getShare();
  if (!share) return;
  const next = { ...share, token: token.trim() };
  if (!next.token) throw new ServiceError('GitHub anahtarını yapıştır.', 'token');
  await checkRepo(next);
  await patchShare(share.key, { token: next.token });
  await syncShare();
}

/** Yeni anahtar üretir; eski link bundan sonra açılmaz */
export async function renewShareLink(): Promise<void> {
  await exclusive(async () => {
    const current = await getShare();
    if (!current) return;
    const share = await syncNow(current); // başka cihazdaki son kayıtlar eski anahtarla alınsın
    const key = newShareKey();
    const snapshot = await buildSnapshot();
    const written = await putRemote(share, await encryptJson(snapshot, key), share.remoteSha);
    if (!written) throw new ServiceError('Kayıtlar bu sırada değişti. Tekrar dene.');
    const lastHash = await sha256(JSON.stringify(snapshot.data));
    await putShare({ ...share, key, remoteSha: written, lastHash, publishedAt: nowISO(), lastError: null });
  });
}

export async function stopShare(): Promise<void> {
  await exclusive(async () => {
    const share = await getShare();
    if (!share) return;
    // Link başka cihazda yenilendiyse yayın artık o cihazındır; yalnızca bu cihaz ayrılır
    const sha = await getRemoteSha(share);
    const mine =
      sha === share.remoteSha ||
      (sha !== null && (await decryptJson(await getRemoteBlob(share, sha), share.key).then(() => true, () => false)));
    if (mine) await deleteRemote(share);
    await db.settings.delete(SHARE_KEY);
  });
}
