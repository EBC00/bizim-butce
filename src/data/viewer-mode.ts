// Görüntüleme linki ve görüntüleme modu
//
// Link: https://<site>/izle/#<sahip>/<depo>/<anahtar>
// "#" sonrasını tarayıcı hiçbir sunucuya göndermez; anahtar yalnızca linki bilendedir.
// Linki açan cihazda uygulama salt okunur çalışır ve kayıtları ayrı bir veritabanında
// tutar; yöneticinin kendi cihazındaki kayıtlara dokunmaz.

const LINK_KEY = 'bizim-butce:izleme-linki';

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export type ShareLink = { owner: string; repo: string; key: string };

const OWNER = /^[A-Za-z0-9-]{1,39}$/;
const REPO = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;

export function isValidRepo(owner: string, repo: string): boolean {
  return OWNER.test(owner) && REPO.test(repo);
}

/** Tam linki ya da yalnızca "#" sonrasını okur; geçersizse null */
export function parseShareLink(text: string): ShareLink | null {
  const [owner = '', repo = '', key = '', ...rest] = text.trim().split('#').pop()!.split('/');
  if (rest.length > 0 || !isValidRepo(owner, repo) || !KEY.test(key)) return null;
  return { owner, repo, key };
}

const serialize = (link: ShareLink) => `${link.owner}/${link.repo}/${link.key}`;

export function shareLinkUrl(link: ShareLink): string {
  return `${window.location.origin}${BASE_PATH}/izle/#${serialize(link)}`;
}

function readStoredLink(): ShareLink | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(LINK_KEY) ?? window.localStorage.getItem(LINK_KEY);
    return raw ? parseShareLink(raw) : null;
  } catch {
    return null;
  }
}

/** Görüntüleme modundaysa link, değilse null. Sayfa yüklenirken bir kez belirlenir. */
export const viewerLink: ShareLink | null = readStoredLink();
export const isViewer = viewerLink !== null;

/** persist: false ise yalnızca bu sekmede geçerlidir (yönetici kendi linkini denerken) */
export function enterViewerMode(link: ShareLink, persist: boolean): void {
  window.sessionStorage.setItem(LINK_KEY, serialize(link));
  if (persist) window.localStorage.setItem(LINK_KEY, serialize(link));
  window.location.replace(`${BASE_PATH}/`);
}

export function leaveViewerMode(): void {
  window.sessionStorage.removeItem(LINK_KEY);
  window.localStorage.removeItem(LINK_KEY);
  window.location.replace(`${BASE_PATH}/`);
}
