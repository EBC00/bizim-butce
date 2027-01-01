// Yönetici oturumu
//
// İki çeşit oturum vardır:
//  - Geçici: yalnızca bu sekmede geçerli (sessionStorage); 8 saat sonra ya da
//    sekme kapanınca biter.
//  - "Bu cihazda hatırla": tarayıcıda saklanır (localStorage), 90 gün geçerlidir.
//    Telefonda her kayıtta PIN girmemek için.
// "Kilitle" ikisini de kapatır. PIN değişince eski oturumlar geçersiz olur,
// çünkü oturum PIN'in sürüm numarasını taşır.
import { ADMIN_REMEMBER_DAYS, ADMIN_SESSION_HOURS } from '@/lib/constants';

const SESSION_KEY = 'bizim-butce:yonetici';
const DEVICE_KEY = 'bizim-butce:yonetici-cihaz';
const EVENT = 'bizim-butce:yonetici-degisti';

type StoredSession = { version: number; expiresAt: number };
type Kind = 'session' | 'device';

function storageFor(kind: Kind): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return kind === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

const keyFor = (kind: Kind) => (kind === 'session' ? SESSION_KEY : DEVICE_KEY);

function readSession(kind: Kind): StoredSession | null {
  try {
    const raw = storageFor(kind)?.getItem(keyFor(kind));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof value.version !== 'number' || typeof value.expiresAt !== 'number') return null;
    if (value.expiresAt <= Date.now()) return null;
    return { version: value.version, expiresAt: value.expiresAt };
  } catch {
    return null;
  }
}

function writeSession(kind: Kind, session: StoredSession | null) {
  try {
    const storage = storageFor(kind);
    if (!storage) return;
    if (session) storage.setItem(keyFor(kind), JSON.stringify(session));
    else storage.removeItem(keyFor(kind));
  } catch {
    // Depolama kapalıysa (ör. bazı gizli sekmeler) oturum saklanamaz; sessizce geç.
  }
}

function notify() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

/** Verilen PIN sürümü için geçerli bir yönetici oturumu var mı? */
export function hasAdminSession(version: number): boolean {
  return readSession('session')?.version === version || readSession('device')?.version === version;
}

/** "Bu cihazda hatırla" açık mı? */
export function isRememberedOnDevice(): boolean {
  return readSession('device') !== null;
}

export function startAdminSession(version: number, remember: boolean): void {
  const now = Date.now();
  writeSession('session', { version, expiresAt: now + ADMIN_SESSION_HOURS * 3_600_000 });
  writeSession('device', remember ? { version, expiresAt: now + ADMIN_REMEMBER_DAYS * 86_400_000 } : null);
  notify();
}

export function clearAdminSession(): void {
  writeSession('session', null);
  writeSession('device', null);
  notify();
}

export function subscribeAdminSession(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  document.addEventListener('visibilitychange', callback);
  const timer = window.setInterval(callback, 60_000);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
    document.removeEventListener('visibilitychange', callback);
    window.clearInterval(timer);
  };
}
