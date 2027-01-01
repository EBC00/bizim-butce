// Yayınlanan kayıtların şifrelenmesi (AES-256-GCM). GitHub'daki dosya herkese açık
// olsa da içeriği yalnızca linkteki anahtarla okunabilir.
import { ServiceError } from './errors';
import { fromBase64, subtle, toBase64 } from './security';

const FILE_APP = 'bizim-butce-yayin';

const toUrlSafe = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrlSafe = (text: string) => text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);

export function newShareKey(): string {
  return toUrlSafe(toBase64(globalThis.crypto.getRandomValues(new Uint8Array(32))));
}

function importKey(key: string, usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  return subtle().importKey('raw', fromBase64(fromUrlSafe(key)), 'AES-GCM', false, [usage]);
}

export async function encryptJson(value: unknown, key: string): Promise<string> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const data = await subtle().encrypt({ name: 'AES-GCM', iv }, await importKey(key, 'encrypt'), plain);
  return JSON.stringify({ app: FILE_APP, format: 1, iv: toBase64(iv), data: toBase64(new Uint8Array(data)) });
}

/** Anahtar uymuyorsa ya da dosya bozuksa "link" alanlı ServiceError fırlatır */
export async function decryptJson(text: string, key: string): Promise<unknown> {
  try {
    const file = JSON.parse(text) as { app?: unknown; iv: string; data: string };
    if (file.app !== FILE_APP) throw new Error('Tanınmayan dosya');
    const plain = await subtle().decrypt(
      { name: 'AES-GCM', iv: fromBase64(file.iv) },
      await importKey(key, 'decrypt'),
      fromBase64(file.data),
    );
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new ServiceError('Bu link artık geçerli değil. Gönderen kişiden yeni link iste.', 'link');
  }
}

export async function sha256(text: string): Promise<string> {
  return toBase64(new Uint8Array(await subtle().digest('SHA-256', new TextEncoder().encode(text))));
}
