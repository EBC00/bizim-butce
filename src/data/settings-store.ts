// Ayar kayıtları (PIN özeti ve uygulama bilgileri) "settings" tablosunda tutulur.
import { db } from './db';

export type AuthSettings = {
  pinHash: string;
  salt: string;
  iterations: number;
  /** PIN her değiştiğinde artar; eski yönetici oturumlarını geçersiz kılar */
  version: number;
  failedAttempts: number;
  /** Hatalı denemeler yüzünden kilitliyse bitiş zamanı (ms), değilse null */
  lockedUntil: number | null;
};

export type MetaSettings = {
  setupCompletedAt: string | null;
  lastBackupAt: string | null;
  lastMergeAt: string | null;
  lastRestoreAt: string | null;
};

const AUTH_KEY = 'auth';
const META_KEY = 'meta';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

export async function getAuth(): Promise<AuthSettings | null> {
  const v = asRecord((await db.settings.get(AUTH_KEY))?.value);
  if (
    typeof v.pinHash !== 'string' ||
    typeof v.salt !== 'string' ||
    typeof v.iterations !== 'number' ||
    typeof v.version !== 'number'
  ) {
    return null;
  }
  return {
    pinHash: v.pinHash,
    salt: v.salt,
    iterations: v.iterations,
    version: v.version,
    failedAttempts: typeof v.failedAttempts === 'number' ? v.failedAttempts : 0,
    lockedUntil: typeof v.lockedUntil === 'number' ? v.lockedUntil : null,
  };
}

export async function putAuth(value: AuthSettings): Promise<void> {
  await db.settings.put({ key: AUTH_KEY, value });
}

export async function getMeta(): Promise<MetaSettings> {
  const v = asRecord((await db.settings.get(META_KEY))?.value);
  const pick = (key: keyof MetaSettings) => (typeof v[key] === 'string' ? (v[key] as string) : null);
  return {
    setupCompletedAt: pick('setupCompletedAt'),
    lastBackupAt: pick('lastBackupAt'),
    lastMergeAt: pick('lastMergeAt'),
    lastRestoreAt: pick('lastRestoreAt'),
  };
}

export async function updateMeta(patch: Partial<MetaSettings>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await getMeta();
    await db.settings.put({ key: META_KEY, value: { ...current, ...patch } });
  });
}
