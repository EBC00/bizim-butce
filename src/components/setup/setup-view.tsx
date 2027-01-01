'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileUp, Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PinInput } from '@/components/admin/pin-form';
import { AppLoading, Logo } from '@/components/layout/logo';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { getSetupStatus, completeSetup } from '@/data/auth';
import { readBackupFile, summarizeBackup, type BackupFile } from '@/data/backup';
import { ServiceError, errorMessage } from '@/data/errors';
import { requestPersistentStorage } from '@/data/storage';
import { isViewer } from '@/data/viewer-mode';
import { useIsClient, usePlatform } from '@/lib/client';
import { PIN_RULE_TEXT, isValidPin } from '@/lib/validation';

const MAX_PEOPLE = 6;

export function SetupView() {
  const isClient = useIsClient();
  if (!isClient) return <AppLoading />;
  return isViewer ? <ViewerRedirect /> : <SetupGuard />;
}

/** Görüntüleme linkiyle gelen kişi kurulum görmez */
function ViewerRedirect() {
  const router = useRouter();
  useEffect(() => router.replace('/'), [router]);
  return <AppLoading />;
}

function SetupGuard() {
  const status = useLiveQuery(() => getSetupStatus(), []);
  const router = useRouter();
  useEffect(() => {
    if (status === 'ready') router.replace('/');
  }, [status, router]);
  if (status !== 'needs-setup') return <AppLoading />;
  return <SetupForm />;
}

type Errors = { people?: string; backup?: string; pin?: string; pin2?: string };

function SetupForm() {
  const uid = useId();
  const router = useRouter();
  const platform = usePlatform();
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'new' | 'backup'>('new');
  const [names, setNames] = useState(['', '']);
  const [backup, setBackup] = useState<{ file: string; data: BackupFile } | null>(null);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const data = await readBackupFile(file);
      setBackup({ file: file.name, data });
      setErrors((e) => ({ ...e, backup: undefined }));
    } catch (error) {
      setBackup(null);
      setErrors((e) => ({ ...e, backup: errorMessage(error) }));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Errors = {};
    if (mode === 'new' && names.every((n) => !n.trim())) found.people = 'En az bir kişi adı yazın.';
    if (mode === 'backup' && !backup) found.backup = 'Bir yedek dosyası seçin.';
    if (!isValidPin(pin)) found.pin = PIN_RULE_TEXT;
    else if (pin !== pin2) found.pin2 = 'PIN’ler aynı değil.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    try {
      await completeSetup({
        pin,
        people: mode === 'new' ? names : [],
        backup: mode === 'backup' ? (backup?.data ?? null) : null,
        remember,
      });
      void requestPersistentStorage();
      toast.success('Kurulum tamamlandı. Hoş geldin!');
      router.replace('/');
    } catch (error) {
      if (error instanceof ServiceError && error.field === 'people') setErrors({ people: error.message });
      else if (error instanceof ServiceError && error.field === 'pin') setErrors({ pin: error.message });
      else toast.error(errorMessage(error));
      setPending(false);
    }
  }

  const summary = backup ? summarizeBackup(backup.data) : null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Logo className="size-11" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Bizim Bütçe</h1>
          <p className="text-sm text-slate-600">Aile gelir ve gider takibi</p>
        </div>
      </div>

      {platform === 'ios-browser' && (
        <Notice tone="warning" className="mb-4" title="Ana ekrana ekleyecek misin?">
          Önce Safari’de <strong>Paylaş → Ana Ekrana Ekle</strong> yap, sonra kurulumu ana ekrandaki simgeden açıp orada
          tamamla. iPhone, ana ekran uygulamasının verilerini Safari’den ayrı tutar.
        </Notice>
      )}

      <Card padding="lg">
        <form onSubmit={submit} noValidate className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">İlk kurulum</h2>
            <p className="mt-1 text-sm text-slate-600">
              Kayıtları girecek kişi içindir. Kayıtlar bu cihazda saklanır; görüntüleme linki açarsan şifreli bir
              kopyası GitHub’a da yazılır.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Sadece görmek için link aldıysan kurulum yapma, sana gönderilen linki yeniden aç.
            </p>
          </div>

          <Segmented
            label="Nasıl başlamak istersin?"
            value={mode}
            onChange={(value) => {
              setMode(value);
              setErrors({});
            }}
            className="flex w-full"
            options={[
              { value: 'new', label: 'Yeni başla' },
              { value: 'backup', label: 'Yedekten başla' },
            ]}
          />

          {mode === 'new' ? (
            <Field
              label="Kimler kayıt girecek?"
              error={errors.people}
              hint="Geliri alan / harcamayı yapan olarak seçilir. Sonradan Ayarlar’dan değiştirebilirsin."
            >
              <div className="space-y-2">
                {names.map((name, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      aria-label={`${index + 1}. kişinin adı`}
                      placeholder={`${index + 1}. kişinin adı`}
                      value={name}
                      maxLength={40}
                      autoComplete="off"
                      onChange={(e) => {
                        const value = e.target.value;
                        setNames((list) => list.map((n, i) => (i === index ? value : n)));
                        setErrors((er) => ({ ...er, people: undefined }));
                      }}
                      aria-invalid={errors.people ? true : undefined}
                    />
                    {names.length > 1 && (
                      <IconButton
                        label={`${index + 1}. kişiyi kaldır`}
                        className="size-11"
                        onClick={() => setNames((list) => list.filter((_, i) => i !== index))}
                      >
                        <X />
                      </IconButton>
                    )}
                  </div>
                ))}
                {names.length < MAX_PEOPLE && (
                  <Button variant="ghost" size="sm" onClick={() => setNames((list) => [...list, ''])}>
                    <Plus /> Kişi ekle
                  </Button>
                )}
              </div>
            </Field>
          ) : (
            <Field
              label="Yedek dosyası"
              error={errors.backup}
              hint="Daha önce bu uygulamadan aldığın .json yedek dosyası."
            >
              <div className="space-y-2">
                <Button variant="secondary" onClick={() => fileInput.current?.click()}>
                  <FileUp /> {backup ? 'Başka dosya seç' : 'Dosya seç'}
                </Button>
                {backup && summary && (
                  <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    <span className="block truncate font-medium text-slate-900">{backup.file}</span>
                    {summary.transactions} kayıt, {summary.people} kişi, {summary.categories} kategori
                  </p>
                )}
              </div>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={onFile}
              />
            </Field>
          )}

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div>
              <h3 className="font-medium text-slate-900">Yönetici PIN’i</h3>
              <p className="mt-0.5 text-sm text-slate-600">
                Kayıt eklemek, düzenlemek ve silmek için sorulur. PIN olmadan herkes sadece görüntüleyebilir.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="PIN" htmlFor={`${uid}-pin`} error={errors.pin} hint={PIN_RULE_TEXT}>
                <PinInput id={`${uid}-pin`} value={pin} onChange={setPin} invalid={!!errors.pin} />
              </Field>
              <Field label="PIN (tekrar)" htmlFor={`${uid}-pin2`} error={errors.pin2}>
                <PinInput id={`${uid}-pin2`} value={pin2} onChange={setPin2} invalid={!!errors.pin2} />
              </Field>
            </div>
            <Checkbox
              checked={remember}
              onChange={setRemember}
              label="Bu cihazda hatırla"
              hint="Bu cihazda PIN tekrar sorulmaz (90 gün). Ortak kullanılan bir bilgisayardaysan işareti kaldır."
            />
          </div>

          <Button type="submit" size="lg" className="w-full" pending={pending}>
            Kurulumu tamamla
          </Button>
        </form>
      </Card>
    </div>
  );
}
