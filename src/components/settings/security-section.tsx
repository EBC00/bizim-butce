'use client';
import { Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { useId, useState, useSyncExternalStore, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PinInput } from '@/components/admin/pin-form';
import { useAdmin } from '@/components/admin/admin-provider';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { isRememberedOnDevice, subscribeAdminSession } from '@/data/admin-session';
import { changePin } from '@/data/auth';
import { ServiceError, errorMessage } from '@/data/errors';
import { PIN_RULE_TEXT, isValidPin } from '@/lib/validation';

export function SecuritySection() {
  const { isAdmin, openPin, lock } = useAdmin();
  const remembered = useSyncExternalStore(subscribeAdminSession, isRememberedOnDevice, () => false);

  return (
    <Card id="guvenlik" className="scroll-mt-24">
      <CardHeader title="PIN ve güvenlik" description="PIN, bu cihazda kayıt eklemeyi ve değiştirmeyi kilitler." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm">
        <span className="flex items-center gap-2 text-slate-700">
          {isAdmin ? (
            <>
              <ShieldCheck className="size-4 text-emerald-700" aria-hidden />
              Yönetici modu açık{remembered ? ' · bu cihazda hatırlanıyor' : ''}
            </>
          ) : (
            <>
              <Lock className="size-4 text-slate-500" aria-hidden />
              Görüntüleme modu
            </>
          )}
        </span>
        {isAdmin ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              lock();
              toast('Kilitlendi. Görüntüleme modundasın.');
            }}
          >
            <Lock /> Kilitle
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={openPin}>
            Yönetici girişi
          </Button>
        )}
      </div>
      {isAdmin ? (
        <ChangePinForm />
      ) : (
        <p className="text-sm text-slate-600">PIN’i değiştirmek için önce yönetici girişi yap.</p>
      )}
      <p className="mt-5 flex gap-2 text-sm text-slate-500">
        <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
        PIN yalnızca şifrelenmiş (özet) hâliyle saklanır. Veriler bu cihazın tarayıcısında durduğu için PIN, cihazı
        eline alan birine karşı bir kilit görevi görür; telefonunun kendi ekran kilidini de açık tut.
      </p>
    </Card>
  );
}

function ChangePinForm() {
  const uid = useId();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; repeat?: string }>({});
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!current) found.current = 'Mevcut PIN’i girin.';
    if (!isValidPin(next)) found.next = PIN_RULE_TEXT;
    else if (next !== repeat) found.repeat = 'PIN’ler aynı değil.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setPending(true);
    try {
      await changePin(current, next);
      toast.success('PIN değiştirildi.');
      setCurrent('');
      setNext('');
      setRepeat('');
    } catch (error) {
      if (error instanceof ServiceError && error.field === 'currentPin') setErrors({ current: error.message });
      else if (error instanceof ServiceError && error.field === 'newPin') setErrors({ next: error.message });
      else toast.error(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3" noValidate>
      <Field label="Mevcut PIN" htmlFor={`${uid}-current`} error={errors.current}>
        <PinInput id={`${uid}-current`} value={current} onChange={setCurrent} invalid={!!errors.current} />
      </Field>
      <Field label="Yeni PIN" htmlFor={`${uid}-next`} error={errors.next} hint="4-8 rakam">
        <PinInput id={`${uid}-next`} value={next} onChange={setNext} invalid={!!errors.next} />
      </Field>
      <Field label="Yeni PIN (tekrar)" htmlFor={`${uid}-repeat`} error={errors.repeat}>
        <PinInput id={`${uid}-repeat`} value={repeat} onChange={setRepeat} invalid={!!errors.repeat} />
      </Field>
      <div className="sm:col-span-3 sm:flex sm:justify-end">
        <Button type="submit" pending={pending} className="w-full sm:w-auto">
          PIN’i değiştir
        </Button>
      </div>
    </form>
  );
}
