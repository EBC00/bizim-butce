// Bu cihaza özel küçük tercihler (localStorage). Kayıt verisi değildir.

const CHOICES_KEY = 'bizim-butce:son-secimler';
const INSTALL_HINT_KEY = 'bizim-butce:ana-ekran-ipucu-kapali';

/** Hızlı giriş için son seçilen kişi ve ödeme yöntemi hatırlanır */
export type LastChoices = {
  expensePersonId?: string;
  incomePersonId?: string;
  paymentMethod?: string;
};

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // depolama kapalıysa tercih hatırlanmaz; uygulama yine çalışır
  }
}

export function readLastChoices(): LastChoices {
  const value = read(CHOICES_KEY);
  if (!value || typeof value !== 'object') return {};
  const o = value as Record<string, unknown>;
  const s = (k: string) => (typeof o[k] === 'string' ? (o[k] as string) : undefined);
  return { expensePersonId: s('expensePersonId'), incomePersonId: s('incomePersonId'), paymentMethod: s('paymentMethod') };
}

export function saveLastChoices(patch: LastChoices): void {
  write(CHOICES_KEY, { ...readLastChoices(), ...patch });
}

export function isInstallHintDismissed(): boolean {
  return read(INSTALL_HINT_KEY) === true;
}

export function dismissInstallHint(): void {
  write(INSTALL_HINT_KEY, true);
}
