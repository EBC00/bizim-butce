'use client';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { resetForgottenPin, unlockAdmin } from '@/data/auth';
import { errorMessage } from '@/data/errors';
import { isTouchDevice } from '@/lib/client';
import { PIN_MAX_LENGTH, PIN_MIN_LENGTH } from '@/lib/constants';
import { normalizeForSearch } from '@/lib/text';
import { PIN_RULE_TEXT, isValidPin } from '@/lib/validation';

function PinInput(props: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  invalid?: boolean;
  large?: boolean;
}) {
  return (
    <Input
      id={props.id}
      type="password"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      maxLength={PIN_MAX_LENGTH}
      autoFocus={props.autoFocus}
      data-autofocus={props.autoFocus || undefined}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value.replace(/\D/g, ''))}
      aria-invalid={props.invalid || undefined}
      className={props.large ? 'text-center text-2xl tracking-[0.4em]' : 'tracking-[0.3em]'}
    />
  );
}

/** PIN ile yönetici girişi. Hem açılır pencerede hem sayfa içinde kullanılır. */
export function PinForm({ onSuccess, autoFocus = false }: { onSuccess?: () => void; autoFocus?: boolean }) {
  const id = useId();
  const [pin, setPin] = useState('');
  const [remember, setRemember] = useState(isTouchDevice);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await unlockAdmin(pin, remember);
      toast.success('Yönetici modu açıldı.');
      onSuccess?.();
    } catch (err) {
      setError(errorMessage(err));
      setPin('');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="PIN" htmlFor={`${id}-pin`} error={error}>
          <PinInput id={`${id}-pin`} value={pin} onChange={setPin} autoFocus={autoFocus} invalid={!!error} large />
        </Field>
        <Checkbox
          checked={remember}
          onChange={setRemember}
          label="Bu cihazda hatırla"
          hint="Telefonunda her kayıtta PIN sorulmaz. İstediğin an “Kilitle” ile kapatabilirsin."
        />
        <Button type="submit" size="lg" className="w-full" pending={pending} disabled={pin.length < PIN_MIN_LENGTH}>
          Giriş yap
        </Button>
        <button
          type="button"
          onClick={() => setForgotOpen(true)}
          className="w-full py-1 text-center text-sm font-medium text-teal-700 hover:underline"
        >
          PIN&apos;imi unuttum
        </button>
      </form>
      <ForgotPinDialog
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        onDone={() => {
          setForgotOpen(false);
          onSuccess?.();
        }}
      />
    </>
  );
}

function ForgotPinDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="PIN'i sıfırla"
      description="PIN, bu cihazdaki düzenleme kilididir. Sıfırlamak kayıtlarını silmez."
    >
      <ForgotPinForm onDone={onDone} />
    </Modal>
  );
}

function ForgotPinForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [confirmText, setConfirmText] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [errors, setErrors] = useState<{ confirm?: string; pin?: string; pin2?: string }>({});
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: typeof errors = {};
    if (normalizeForSearch(confirmText) !== 'sifirla') next.confirm = 'Onaylamak için kutuya SIFIRLA yazın.';
    if (!isValidPin(pin)) next.pin = PIN_RULE_TEXT;
    else if (pin !== pin2) next.pin2 = "PIN'ler aynı değil.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setPending(true);
    try {
      await resetForgottenPin(pin, isTouchDevice());
      toast.success('Yeni PIN kaydedildi.');
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Onay için SIFIRLA yazın" htmlFor={`${id}-confirm`} error={errors.confirm}>
        <Input
          id={`${id}-confirm`}
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          aria-invalid={errors.confirm ? true : undefined}
        />
      </Field>
      <Field label="Yeni PIN" htmlFor={`${id}-pin`} hint={PIN_RULE_TEXT} error={errors.pin}>
        <PinInput id={`${id}-pin`} value={pin} onChange={setPin} invalid={!!errors.pin} />
      </Field>
      <Field label="Yeni PIN (tekrar)" htmlFor={`${id}-pin2`} error={errors.pin2}>
        <PinInput id={`${id}-pin2`} value={pin2} onChange={setPin2} invalid={!!errors.pin2} />
      </Field>
      <Button type="submit" variant="danger" size="lg" className="w-full" pending={pending}>
        PIN&apos;i sıfırla
      </Button>
    </form>
  );
}

export { PinInput };
