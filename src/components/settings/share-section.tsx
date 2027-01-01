'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, ExternalLink, KeyRound, RefreshCw, Share2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { AdminNote } from '@/components/admin/admin-only';
import { useAdmin } from '@/components/admin/admin-provider';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/ui/modal';
import { Badge, Notice } from '@/components/ui/misc';
import { errorMessage, ServiceError } from '@/data/errors';
import {
  changeShareToken,
  detectRepo,
  getShare,
  renewShareLink,
  startShare,
  stopShare,
  syncShare,
  type ShareSettings,
} from '@/data/share';
import { shareLinkUrl } from '@/data/viewer-mode';
import { formatDateTimeTR } from '@/lib/dates';

/** İzinleri önceden seçilmiş GitHub anahtarı sayfası */
const TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?' +
  new URLSearchParams({ name: 'Bizim Bütçe', contents: 'write', expires_in: '365' }).toString();

export function ShareSection() {
  const { isAdmin } = useAdmin();
  const share = useLiveQuery(() => getShare(), []);
  return (
    <Card id="paylasim" className="scroll-mt-24">
      <CardHeader
        title="Görüntüleme linki"
        description="Linki açan kişi kayıtlarını sadece görür; ekleyemez, değiştiremez, silemez. PIN ya da kurulum istenmez."
      />
      {!isAdmin ? (
        <AdminNote text="Linki görmek için yönetici girişi gerekir." />
      ) : share === undefined ? null : share ? (
        <ActiveShare share={share} />
      ) : (
        <StartForm />
      )}
    </Card>
  );
}

function TokenLink() {
  return (
    <a
      href={TOKEN_URL}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-medium text-teal-800 underline underline-offset-2"
    >
      GitHub anahtar sayfasını aç <ExternalLink className="size-3.5" aria-hidden />
    </a>
  );
}

function StartForm() {
  const [repo, setRepo] = useState(detectRepo);
  const [token, setToken] = useState('');
  const [existingLink, setExistingLink] = useState('');
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setWorking(true);
    setError(null);
    try {
      await startShare({ repo, token, existingLink });
      toast.success('Link hazır.');
    } catch (e) {
      setError({ field: e instanceof ServiceError ? e.field : undefined, message: errorMessage(e) });
    } finally {
      setWorking(false);
    }
  }

  const errorFor = (field: string) => (error?.field === field ? error.message : null);
  const general = error && !['repo', 'token', 'link'].includes(error.field ?? '') ? error.message : null;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
        <li>
          <TokenLink />
        </li>
        <li>
          <strong>Repository access</strong> bölümünde <strong>Only select repositories</strong> deyip bu sitenin
          deposunu seç.
        </li>
        <li>
          <strong>Contents: Read and write</strong> yazdığını kontrol et, <strong>Generate token</strong>’a bas.
        </li>
        <li>Çıkan anahtarı kopyalayıp aşağıya yapıştır.</li>
      </ol>
      <Field label="GitHub deposu" htmlFor="share-repo" error={errorFor('repo')}>
        <Input
          id="share-repo"
          value={repo}
          onChange={(e) => setRepo(e.target.value)}
          placeholder="kullanıcı-adı/bizim-butce"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(errorFor('repo'))}
        />
      </Field>
      <Field
        label="GitHub anahtarı"
        htmlFor="share-token"
        error={errorFor('token')}
        hint="Yalnızca bu cihazda saklanır. Linke ve yedeğe girmez."
      >
        <Input
          id="share-token"
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="github_pat_…"
          aria-invalid={Boolean(errorFor('token'))}
        />
      </Field>
      <Field
        label="Mevcut link"
        optional
        htmlFor="share-link"
        error={errorFor('link')}
        hint="Başka telefon ya da bilgisayarda link açtıysan yapıştır; kayıtlar bu cihaza da gelir."
      >
        <Input
          id="share-link"
          value={existingLink}
          onChange={(e) => setExistingLink(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(errorFor('link'))}
        />
      </Field>
      {general && <Notice tone="warning">{general}</Notice>}
      <Button type="submit" pending={working}>
        Linki oluştur
      </Button>
    </form>
  );
}

function ActiveShare({ share }: { share: ShareSettings }) {
  const url = shareLinkUrl(share);
  const [canShare] = useState(() => typeof navigator.share === 'function');
  const [local] = useState(() => ['localhost', '127.0.0.1'].includes(window.location.hostname));
  const [working, setWorking] = useState(false);
  const [confirm, setConfirm] = useState<'renew' | 'stop' | null>(null);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [token, setToken] = useState('');

  async function run(task: () => Promise<unknown>, done?: string) {
    setWorking(true);
    try {
      await task();
      if (done) toast.success(done);
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    } finally {
      setWorking(false);
    }
  }

  function copy() {
    navigator.clipboard.writeText(url).then(
      () => toast.success('Link kopyalandı.'),
      () => toast.error('Kopyalanamadı. Linki elle seçip kopyala.'),
    );
  }

  function send() {
    navigator.share({ title: 'Bizim Bütçe', url }).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) copy();
    });
  }

  return (
    <div className="space-y-4">
      {local && (
        <Notice tone="warning">Bu adres yalnızca bu bilgisayarda çalışır. Göndereceğin linki yayındaki siteden al.</Notice>
      )}
      <Input readOnly value={url} aria-label="Görüntüleme linki" onFocus={(e) => e.target.select()} />
      <div className="flex flex-wrap gap-2">
        {canShare && (
          <Button onClick={send}>
            <Share2 /> Gönder
          </Button>
        )}
        <Button variant={canShare ? 'secondary' : 'primary'} onClick={copy}>
          <Copy /> Kopyala
        </Button>
        <Button
          variant="secondary"
          pending={working && !confirm}
          onClick={() =>
            void run(async () => {
              if (!(await syncShare())) throw new ServiceError((await getShare())?.lastError ?? 'Güncellenemedi.');
            }, 'Linkteki kayıtlar güncel.')
          }
        >
          <RefreshCw /> Şimdi güncelle
        </Button>
      </div>
      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Badge tone={share.lastError ? 'warning' : 'success'}>{share.lastError ? 'Güncellenemedi' : 'Açık'}</Badge>
        {share.lastError ?? (share.publishedAt ? `Son güncelleme: ${formatDateTimeTR(share.publishedAt)}` : '')}
      </p>
      <p className="text-sm text-slate-600">
        Yeni kayıtlar linke kendiliğinden gider. Linki kime verirsen o görür, bu yüzden yalnızca güvendiğin kişiye gönder.
      </p>

      {tokenOpen || share.lastError?.includes('anahtar') ? (
        <form
          className="space-y-3 rounded-xl border border-slate-200 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => changeShareToken(token), 'Anahtar kaydedildi.').then((ok) => {
              if (!ok) return;
              setToken('');
              setTokenOpen(false);
            });
          }}
        >
          <Field label="Yeni GitHub anahtarı" htmlFor="share-new-token" hint={<TokenLink />}>
            <Input
              id="share-new-token"
              type="password"
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </Field>
          <Button type="submit" size="sm" pending={working}>
            Kaydet
          </Button>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
        <Button variant="ghost" size="sm" onClick={() => setTokenOpen((open) => !open)}>
          <KeyRound /> Anahtarı değiştir
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirm('renew')}>
          Yeni link oluştur
        </Button>
        <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setConfirm('stop')}>
          Paylaşımı kapat
        </Button>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        pending={working}
        title={confirm === 'renew' ? 'Yeni link oluşturulsun mu?' : 'Paylaşım kapatılsın mı?'}
        description={
          confirm === 'renew'
            ? 'Eski link çalışmaz olur. Görmesini istediğin kişilere yeni linki göndermen gerekir.'
            : 'Link açılmaz olur. Bu cihazdaki kayıtların silinmez.'
        }
        confirmLabel={confirm === 'renew' ? 'Yeni link oluştur' : 'Kapat'}
        onConfirm={() =>
          void (confirm === 'renew' ? run(renewShareLink, 'Yeni link hazır.') : run(stopShare, 'Paylaşım kapatıldı.')).then(
            (ok) => ok && setConfirm(null),
          )
        }
      />
    </div>
  );
}
