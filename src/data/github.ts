// Şifreli kayıt dosyasının GitHub'da okunup yazılması.
// Dosya ayrı bir dalda durur; böylece her kayıtta site yeniden derlenmez.
import { ServiceError } from './errors';

const API = process.env.NEXT_PUBLIC_GITHUB_API ?? 'https://api.github.com';
const RAW = process.env.NEXT_PUBLIC_GITHUB_RAW ?? 'https://raw.githubusercontent.com';
const BRANCH = 'veri';
const FILE = 'kayitlar.json';
const RAW_TYPE = 'application/vnd.github.raw+json';

export type Repo = { owner: string; repo: string };
type RepoAccess = Repo & { token: string };

const repoPath = ({ owner, repo }: Repo) => `/repos/${owner}/${repo}`;
const filePath = (r: Repo) => `${repoPath(r)}/contents/${FILE}`;

async function request(url: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(url, { cache: 'no-store', ...init });
  } catch {
    throw new ServiceError('GitHub’a ulaşılamadı. İnternet bağlantını kontrol et.', 'network');
  }
}

function call(access: RepoAccess, path: string, method = 'GET', body?: unknown, accept = 'application/vnd.github+json') {
  return request(`${API}${path}`, {
    method,
    headers: {
      Accept: accept,
      Authorization: `Bearer ${access.token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function fail(response: Response): never {
  if (response.status === 401) {
    throw new ServiceError('GitHub anahtarı geçersiz ya da süresi dolmuş. Yeni anahtar gir.', 'token');
  }
  if (response.status === 429 || response.headers.get('x-ratelimit-remaining') === '0') {
    throw new ServiceError('GitHub kısa süreliğine sınır koydu. Birazdan yeniden denenecek.', 'network');
  }
  if (response.status === 403 || response.status === 404) {
    throw new ServiceError('GitHub anahtarının bu depoya yazma izni yok (Contents: Read and write).', 'token');
  }
  throw new ServiceError(`GitHub şu an yanıt vermiyor (${response.status}). Birazdan yeniden denenecek.`, 'network');
}

/** Anahtarın ve deponun kullanılabilir olduğunu kontrol eder */
export async function checkRepo(access: RepoAccess): Promise<void> {
  const response = await call(access, repoPath(access));
  if (response.status === 404) throw new ServiceError('Bu GitHub deposu bulunamadı.', 'repo');
  if (!response.ok) fail(response);
  const info = (await response.json()) as { private?: boolean };
  if (info.private) throw new ServiceError('Depo gizli. Linkin açılması için herkese açık olmalı.', 'repo');
}

/** Yayındaki dosyanın sürümü; dosya yoksa null */
export async function getRemoteSha(access: RepoAccess): Promise<string | null> {
  const response = await call(access, `${filePath(access)}?ref=${BRANCH}`);
  if (response.status === 404) return null;
  if (!response.ok) fail(response);
  return ((await response.json()) as { sha: string }).sha;
}

export async function getRemoteBlob(access: RepoAccess, sha: string): Promise<string> {
  const response = await call(access, `${repoPath(access)}/git/blobs/${sha}`, 'GET', undefined, RAW_TYPE);
  if (!response.ok) fail(response);
  return response.text();
}

/** Veri dalını site kodundan bağımsız, boş bir geçmişle oluşturur */
async function createBranch(access: RepoAccess): Promise<void> {
  const post = async (path: string, body: unknown) => {
    const response = await call(access, `${repoPath(access)}/git/${path}`, 'POST', body);
    if (!response.ok) fail(response);
    return ((await response.json()) as { sha: string }).sha;
  };
  const content = 'Bizim Bütçe: şifreli kayıtlar. Bu dalı uygulama günceller.\n';
  const tree = await post('trees', { tree: [{ path: 'README.md', mode: '100644', type: 'blob', content }] });
  const commit = await post('commits', { message: 'Veri dalı', tree, parents: [] });
  await post('refs', { ref: `refs/heads/${BRANCH}`, sha: commit });
}

/** Yazar ve yeni sürümü döndürür; dosya bu arada değiştiyse null */
export async function putRemote(access: RepoAccess, text: string, sha: string | null): Promise<string | null> {
  const body = { message: 'Kayıtlar güncellendi', branch: BRANCH, content: btoa(text), ...(sha ? { sha } : {}) };
  let response = await call(access, filePath(access), 'PUT', body);
  if (response.status === 404) {
    const branch = await call(access, `${repoPath(access)}/git/ref/heads/${BRANCH}`);
    if (branch.status !== 404) fail(response);
    await createBranch(access);
    response = await call(access, filePath(access), 'PUT', body);
  }
  if (response.status === 409 || response.status === 422) return null;
  if (!response.ok) fail(response);
  return ((await response.json()) as { content: { sha: string } }).content.sha;
}

export async function deleteRemote(access: RepoAccess): Promise<void> {
  const sha = await getRemoteSha(access);
  if (!sha) return;
  const response = await call(access, filePath(access), 'DELETE', { message: 'Paylaşım kapatıldı', branch: BRANCH, sha });
  if (!response.ok) fail(response);
}

/** Linki açan kişi için: anahtarsız, herkese açık okuma. Dosya kaldırıldıysa null. */
export async function readPublic(r: Repo): Promise<string | null> {
  const api = await request(`${API}${filePath(r)}?ref=${BRANCH}`, { headers: { Accept: RAW_TYPE } }).catch(() => null);
  if (api?.ok) return api.text();
  if (api?.status === 404) return null;
  // Saatlik okuma sınırı dolduysa birkaç dakika gecikebilen ikinci adres
  const raw = await request(`${RAW}/${r.owner}/${r.repo}/${BRANCH}/${FILE}`);
  if (raw.ok) return raw.text();
  if (raw.status === 404) return null;
  throw new ServiceError('Kayıtlar şu an alınamadı. Birazdan tekrar dene.', 'network');
}
