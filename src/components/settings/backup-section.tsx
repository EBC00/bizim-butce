'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, GitMerge, HardDrive, RotateCcw, Share2, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { useAdmin } from '@/components/admin/admin-provider';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/ui/modal';
import { Badge, Notice } from '@/components/ui/misc';
import {
  buildBackup,
  canShareFiles,
  downloadBackupFile,
  mergeBackup,
  readBackupFile,
  restoreFromBackup,
  shareBackupFile,
  summarizeBackup,
  type BackupFile,
} from '@/data/backup';
import { errorMessage } from '@/data/errors';
import { getMeta } from '@/data/settings-store';
import { getStorageInfo, requestPersistentStorage, type StorageInfo } from '@/data/storage';
import { formatDateTimeTR } from '@/lib/dates';
import { normalizeForSearch } from '@/lib/text';

const DAY_MS = 24 * 60 * 60 * 1000;

function useStorageInfo(): [StorageInfo | null, () => void] {
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    getStorageInfo().then((value) => {
      if (alive) setInfo(value);
    });
    return () => {
      alive = false;
    };
  }, [version]);
  return [info, () => setVersion((v) => v + 1)];
}

type Pending = { kind: 'merge' | 'restore'; backup: BackupFile; fileName: string };

export function BackupSection() {
  const { isAdmin, openPin } = useAdmin();
  // Yedek önceden hazırlanır: iPhone'da indirme/paylaşma ancak dokunmanın hemen içinde başlatılabilir.
  const backup = useLiveQuery(() => buildBackup(), []);
  const meta = useLiveQuery(() => getMeta(), []);
  const [storage, refreshStorage] = useStorageInfo();
  const [shareable] = useState(canShareFiles);
  const [pending, setPending] = useState<Pending | null>(null);
  const [working, setWorking] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const mergeInput = useRef<HTMLInputElement>(null);
  const restoreInput = useRef<HTMLInputElement>(null);

  const summary = backup ? summarizeBackup(backup) : null;
  const lastBackupAt = meta?.lastBackupAt ?? null;
  const [checkedAt] = useState(() => Date.now());
  const backupOld = summary !== null && summary.transactions > 0 && (!lastBackupAt || checkedAt - Date.parse(lastBackupAt) > 7 * DAY_MS);

  function download() {
    if (!backup) return;
    try {
      const name = downloadBackupFile(backup);
      toast.success('Yedek indirildi.', { description: name });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  function share() {
    if (!backup) return;
    shareBackupFile(backup)
      .then((result) => {
        if (result === 'shared') toast.success('Yedek paylaşıldı.');
      })
      .catch((error: unknown) => toast.error(errorMessage(error)));
  }

  async function onFile(kind: Pending['kind'], event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = await readBackupFile(file);
      setConfirmText('');
      setPending({ kind, backup: parsed, fileName: file.name });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function confirmPending() {
    if (!pending) return;
    setWorking(true);
    try {
      if (pending.kind === 'merge') {
        const r = await mergeBackup(pending.backup);
        const parts = [
          `${r.transactionsAdded} yeni kayıt`,
          r.transactionsUpdated > 0 ? `${r.transactionsUpdated} güncellenen` : null,
          r.peopleAdded > 0 ? `${r.peopleAdded} yeni kişi` : null,
          r.categoriesAdded > 0 ? `${r.categoriesAdded} yeni kategori` : null,
        ].filter(Boolean);
        toast.success('Birleştirme tamamlandı.', { description: parts.join(', ') });
      } else {
        await restoreFromBackup(pending.backup);
        toast.success('Yedek geri yüklendi.');
      }
      setPending(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  const pendingSummary = pending ? summarizeBackup(pending.backup) : null;
  const restoreConfirmed = normalizeForSearch(confirmText) === 'geri yukle';

  return (
    <Card id="yedek" className="scroll-mt-24">
      <CardHeader
        title="Yedek ve eşinle paylaşma"
        description="Yedek dosyası, kayıtlarını korumanın ve başka cihaza taşımanın yoludur."
      />

      {backupOld && (
        <Notice tone="warning" className="mb-4" title={lastBackupAt ? 'Son yedek 7 günden eski' : 'Henüz yedek alınmadı'}>
          Telefon kaybolursa ya da tarayıcı verileri silinirse kayıtlar gider. Şimdi bir yedek alıp güvenli bir yere
          (Dosyalar, iCloud Drive, e-posta) kaydet.
        </Notice>
      )}

      <div className="space-y-3">
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="font-medium text-slate-900">Yedek al</p>
          <p className="mt-0.5 text-sm text-slate-600">
            {summary
              ? `${summary.transactions} kayıt, ${summary.people} kişi, ${summary.categories} kategori.`
              : 'Hazırlanıyor…'}{' '}
            {lastBackupAt ? `Son yedek: ${formatDateTimeTR(lastBackupAt)}.` : 'Henüz yedek alınmadı.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {shareable && (
              <Button onClick={share} disabled={!backup}>
                <Share2 /> Paylaş / Kaydet
              </Button>
            )}
            <Button variant={shareable ? 'secondary' : 'primary'} onClick={download} disabled={!backup}>
              <Download /> Dosya olarak indir
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="font-medium text-slate-900">Eşinin kayıtlarını ekle (birleştir)</p>
          <p className="mt-0.5 text-sm text-slate-600">
            Eşin kendi telefonunda “Paylaş”a basıp dosyayı sana göndersin (WhatsApp, AirDrop…). Sen dosyayı burada seç:
            onun kayıtları seninkilere eklenir, hiçbir kaydın silinmez. Aynı dosyayı iki kez seçmek kayıtları
            çoğaltmaz.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => (isAdmin ? mergeInput.current?.click() : openPin())}
            >
              <GitMerge /> Dosya seç ve birleştir
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="font-medium text-slate-900">Yedekten geri yükle</p>
          <p className="mt-0.5 text-sm text-slate-600">
            Bu cihazdaki tüm kayıtların yerine yedekteki kayıtlar gelir. Yeni telefona geçerken kullan.
          </p>
          <div className="mt-3">
            <Button
              variant="secondary"
              className="text-red-700"
              onClick={() => (isAdmin ? restoreInput.current?.click() : openPin())}
            >
              <RotateCcw /> Dosya seç ve geri yükle
            </Button>
          </div>
        </div>
        {!isAdmin && (
          <p className="text-sm text-slate-500">Birleştirme ve geri yükleme için yönetici girişi istenir.</p>
        )}
      </div>

      <input
        ref={mergeInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => onFile('merge', e)}
      />
      <input
        ref={restoreInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => onFile('restore', e)}
      />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
        <span className="flex items-center gap-2 text-slate-700">
          <HardDrive className="size-4 text-slate-500" aria-hidden />
          Kalıcı depolama
          {storage === null ? null : storage.persisted ? (
            <Badge tone="success">Açık</Badge>
          ) : (
            <Badge tone="warning">Kapalı</Badge>
          )}
        </span>
        {storage && !storage.persisted && storage.supported && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              requestPersistentStorage().then((ok) => {
                refreshStorage();
                if (ok) toast.success('Kalıcı depolama açıldı.');
                else toast('Tarayıcı şimdilik izin vermedi. Uygulamayı ana ekrandan kullanmak ve düzenli yedek almak yeterli.');
              });
            }}
          >
            Kalıcı yap
          </Button>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Açıkken tarayıcı, yer darlığında bu uygulamanın verilerini kendiliğinden silmez.
      </p>

      <ConfirmDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={confirmPending}
        pending={working}
        tone={pending?.kind === 'restore' ? 'danger' : 'primary'}
        confirmDisabled={pending?.kind === 'restore' && !restoreConfirmed}
        title={pending?.kind === 'restore' ? 'Tüm kayıtların yerine yedek gelsin mi?' : 'Bu dosya birleştirilsin mi?'}
        confirmLabel={pending?.kind === 'restore' ? 'Evet, geri yükle' : 'Birleştir'}
      >
        {pending && pendingSummary && (
          <div className="space-y-3 text-sm text-slate-700">
            <p className="rounded-xl bg-slate-50 px-4 py-3">
              <span className="block truncate font-medium text-slate-900">{pending.fileName}</span>
              {pendingSummary.transactions} kayıt, {pendingSummary.people} kişi · Hazırlanma:{' '}
              {formatDateTimeTR(pendingSummary.exportedAt)}
            </p>
            {pending.kind === 'restore' ? (
              <>
                <p className="flex gap-2 text-red-700">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  Bu cihazdaki {summary?.transactions ?? 0} kaydın yerine yedekteki kayıtlar gelecek. Önce mevcut
                  verilerin yedeğini alman önerilir.
                </p>
                <label className="block">
                  <span className="mb-1.5 block font-medium text-slate-800">Onay için GERİ YÜKLE yazın</span>
                  <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
                </label>
              </>
            ) : (
              <p>Mevcut kayıtların silinmez. Aynı kayıt iki tarafta da varsa en son değiştirilen hâli kalır.</p>
            )}
          </div>
        )}
      </ConfirmDialog>
    </Card>
  );
}
