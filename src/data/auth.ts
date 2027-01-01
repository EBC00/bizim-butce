// Kurulum ve yönetici (PIN) işlemleri
import { MAX_PIN_ATTEMPTS, PIN_LOCK_MINUTES } from '@/lib/constants';
import { normalizeForSearch } from '@/lib/text';
import { PIN_RULE_TEXT, isValidPin, validateName } from '@/lib/validation';
import { clearAdminSession, isRememberedOnDevice, startAdminSession } from './admin-session';
import { replaceAllDataInTransaction, type BackupFile } from './backup';
import { ensureDefaultCategories } from './categories';
import { db, newId, nowISO } from './db';
import { ServiceError } from './errors';
import { hashPin, verifyPin, type PinHash } from './security';
import { getAuth, getMeta, putAuth, updateMeta, type AuthSettings } from './settings-store';

export type SetupStatus = 'needs-setup' | 'ready';

export async function getSetupStatus(): Promise<SetupStatus> {
  const [auth, meta] = await Promise.all([getAuth(), getMeta()]);
  return auth && meta.setupCompletedAt ? 'ready' : 'needs-setup';
}

function assertPin(pin: string, field = 'pin') {
  if (!isValidPin(pin)) throw new ServiceError(PIN_RULE_TEXT, field);
}

function freshAuth(hash: PinHash, version: number): AuthSettings {
  return {
    pinHash: hash.hash,
    salt: hash.salt,
    iterations: hash.iterations,
    version,
    failedAttempts: 0,
    lockedUntil: null,
  };
}

function cleanPeopleNames(names: string[]): string[] {
  const cleaned = names.map((n) => n.trim()).filter(Boolean);
  if (cleaned.length === 0) throw new ServiceError('En az bir kişi adı yazın.', 'people');
  for (const name of cleaned) {
    const error = validateName(name, 'Kişi adı');
    if (error) throw new ServiceError(error, 'people');
  }
  if (new Set(cleaned.map(normalizeForSearch)).size !== cleaned.length) {
    throw new ServiceError('Aynı isim iki kez yazılmış.', 'people');
  }
  return cleaned;
}

/** İlk kurulum: kişiler (ya da bir yedek dosyası), varsayılan kategoriler ve PIN */
export async function completeSetup(input: {
  pin: string;
  people: string[];
  backup: BackupFile | null;
  remember: boolean;
}): Promise<void> {
  assertPin(input.pin);
  const names = input.backup ? [] : cleanPeopleNames(input.people);
  if ((await getSetupStatus()) === 'ready') {
    throw new ServiceError('Kurulum zaten tamamlanmış. Sayfayı yenileyin.');
  }
  // PIN özeti veritabanı işleminden ÖNCE hesaplanır: IndexedDB işlemleri başka
  // bir beklemeyle (şifreleme) bölünürse kendiliğinden kapanır.
  const hash = await hashPin(input.pin);
  const version = ((await getAuth())?.version ?? 0) + 1;

  await db.transaction('rw', [db.people, db.categories, db.transactions, db.settings], async () => {
    if (input.backup) {
      await replaceAllDataInTransaction(input.backup);
    } else {
      const now = nowISO();
      await db.people.bulkAdd(
        names.map((name, index) => ({
          id: newId(),
          name,
          isActive: true,
          sortOrder: index + 1,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        })),
      );
    }
    await ensureDefaultCategories();
    await putAuth(freshAuth(hash, version));
    const now = nowISO();
    await updateMeta(input.backup ? { setupCompletedAt: now, lastRestoreAt: now } : { setupCompletedAt: now });
  });

  startAdminSession(version, input.remember);
}

/** PIN'i kontrol eder ve yönetici modunu açar. Üst üste hatalı denemede kısa süre kilitlenir. */
export async function unlockAdmin(pin: string, remember: boolean): Promise<void> {
  const auth = await getAuth();
  if (!auth) throw new ServiceError('Önce kurulumu tamamlayın.');

  const now = Date.now();
  if (auth.lockedUntil && auth.lockedUntil > now) {
    const minutes = Math.max(1, Math.ceil((auth.lockedUntil - now) / 60_000));
    throw new ServiceError(`Çok fazla hatalı deneme yapıldı. ${minutes} dakika sonra tekrar deneyin.`, 'pin');
  }
  if (!isValidPin(pin)) throw new ServiceError(PIN_RULE_TEXT, 'pin');

  const ok = await verifyPin(pin, { hash: auth.pinHash, salt: auth.salt, iterations: auth.iterations });
  if (ok) {
    await putAuth({ ...auth, failedAttempts: 0, lockedUntil: null });
    startAdminSession(auth.version, remember);
    return;
  }

  const attempts = auth.failedAttempts + 1;
  if (attempts >= MAX_PIN_ATTEMPTS) {
    await putAuth({ ...auth, failedAttempts: 0, lockedUntil: Date.now() + PIN_LOCK_MINUTES * 60_000 });
    throw new ServiceError(
      `PIN yanlış. Çok fazla hatalı deneme yapıldı; ${PIN_LOCK_MINUTES} dakika sonra tekrar deneyin.`,
      'pin',
    );
  }
  await putAuth({ ...auth, failedAttempts: attempts, lockedUntil: null });
  throw new ServiceError(`PIN yanlış. ${MAX_PIN_ATTEMPTS - attempts} deneme hakkınız kaldı.`, 'pin');
}

export async function changePin(currentPin: string, newPin: string): Promise<void> {
  const auth = await getAuth();
  if (!auth) throw new ServiceError('Önce kurulumu tamamlayın.');
  const ok = await verifyPin(currentPin, { hash: auth.pinHash, salt: auth.salt, iterations: auth.iterations });
  if (!ok) throw new ServiceError('Mevcut PIN yanlış.', 'currentPin');
  assertPin(newPin, 'newPin');
  if (currentPin === newPin) throw new ServiceError('Yeni PIN eskisiyle aynı olamaz.', 'newPin');

  const remember = isRememberedOnDevice();
  const hash = await hashPin(newPin);
  const version = auth.version + 1;
  await putAuth(freshAuth(hash, version));
  startAdminSession(version, remember);
}

/** "PIN'imi unuttum": kayıtlar silinmez, yalnızca yeni PIN belirlenir. */
export async function resetForgottenPin(newPin: string, remember: boolean): Promise<void> {
  assertPin(newPin, 'newPin');
  const auth = await getAuth();
  if (!auth) throw new ServiceError('Önce kurulumu tamamlayın.');
  const hash = await hashPin(newPin);
  const version = auth.version + 1;
  await putAuth(freshAuth(hash, version));
  startAdminSession(version, remember);
}

export function lockAdmin(): void {
  clearAdminSession();
}
