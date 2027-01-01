// Kalıcı depolama: tarayıcıdan, yer darlığında bu sitenin verilerini kendiliğinden
// silmemesini ister. Tarayıcı izin vermezse veriler yine saklanır, sadece bu ek
// güvence olmaz; düzenli yedek almak her durumda önerilir.

export type StorageInfo = {
  supported: boolean;
  persisted: boolean;
  usage: number | null;
  quota: number | null;
};

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getStorageInfo(): Promise<StorageInfo> {
  try {
    const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
    if (!storage) return { supported: false, persisted: false, usage: null, quota: null };
    const persisted = typeof storage.persisted === 'function' ? await storage.persisted() : false;
    const estimate = typeof storage.estimate === 'function' ? await storage.estimate() : {};
    return {
      supported: typeof storage.persist === 'function',
      persisted,
      usage: estimate.usage ?? null,
      quota: estimate.quota ?? null,
    };
  } catch {
    return { supported: false, persisted: false, usage: null, quota: null };
  }
}
