/** Kullanıcıya gösterilebilecek (Türkçe) iş kuralı hatası */
export class ServiceError extends Error {
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = 'ServiceError';
    this.field = field;
  }
}

/** Herhangi bir hatayı kullanıcıya gösterilecek Türkçe mesaja çevirir */
export function errorMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  console.error('[Bizim Bütçe]', error);
  if (error instanceof Error && error.name === 'QuotaExceededError') {
    return 'Tarayıcıda yer kalmadı. Eski yedekleri silip tekrar deneyin.';
  }
  return 'Beklenmeyen bir hata oluştu. Sayfayı yenileyip tekrar deneyin.';
}
