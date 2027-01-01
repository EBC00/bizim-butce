'use client';
// Yalnızca tarayıcıda anlamlı olan küçük React kancaları
import { useSyncExternalStore } from 'react';
import { todayISO } from './dates';

const noopSubscribe = () => () => {};

/** Sayfa tarayıcıda çalışıyorsa true (statik ön oluşturmada false) */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

function subscribeToday(callback: () => void) {
  document.addEventListener('visibilitychange', callback);
  window.addEventListener('focus', callback);
  const timer = window.setInterval(callback, 60_000);
  return () => {
    document.removeEventListener('visibilitychange', callback);
    window.removeEventListener('focus', callback);
    window.clearInterval(timer);
  };
}

/**
 * Türkiye saatine göre bugün ("YYYY-MM-DD"). Telefonda uygulama günlerce arka
 * planda kalıp geri açıldığında da güncellenir.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribeToday, () => todayISO(), () => '');
}

export type Platform = 'ios-browser' | 'ios-app' | 'app' | 'browser';

function detectPlatform(): Platform {
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
  if (ios) return standalone ? 'ios-app' : 'ios-browser';
  return standalone ? 'app' : 'browser';
}

/** iPhone Safari'de mi, ana ekrandan açılmış uygulamada mı? (ön oluşturmada null) */
export function usePlatform(): Platform | null {
  return useSyncExternalStore(noopSubscribe, detectPlatform, () => null);
}

/** Dokunmatik (telefon/tablet) cihaz mı? */
export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
}
