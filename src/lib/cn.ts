import { twMerge } from 'tailwind-merge';

/**
 * Koşullu CSS sınıflarını birleştirir. Çakışan Tailwind sınıflarında sonradan
 * verilen kazanır (ör. bileşenin "text-slate-800"ü yerine dışarıdan "text-red-700").
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return twMerge(classes.filter(Boolean).join(' '));
}
