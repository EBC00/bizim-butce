'use client';
import { useId, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CategoryPicker, ChipGroup } from '@/components/ui/chips';
import { Field, Input, Textarea, inputClass } from '@/components/ui/field';
import { Segmented } from '@/components/ui/segmented';
import type { CategoryItem } from '@/data/categories';
import { ServiceError, errorMessage } from '@/data/errors';
import type { PersonItem } from '@/data/people';
import { createTransaction, deleteTransaction, updateTransaction } from '@/data/transactions';
import { useToday } from '@/lib/client';
import { cn } from '@/lib/cn';
import { PAYMENT_METHODS, type PaymentMethod, type TransactionType } from '@/lib/constants';
import { formatDateTR, parseTRDate } from '@/lib/dates';
import { formatTL, kurusToInput, parseAmountToKurus } from '@/lib/money';
import { readLastChoices, saveLastChoices } from '@/lib/preferences';
import { validateTransactionInput, type TransactionFieldErrors } from '@/lib/validation';
import { DateField } from './date-field';

export type TransactionFormValues = {
  type: TransactionType;
  title: string;
  amountText: string;
  /** null: bugünü takip et (uygulama ertesi gün açılırsa tarih kendiliğinden güncellenir) */
  dateText: string | null;
  categoryId: string;
  personId: string;
  paymentMethod: string;
  description: string;
};

function defaultPerson(type: TransactionType, people: PersonItem[]): string {
  const active = people.filter((p) => p.isActive);
  const last = readLastChoices();
  const remembered = type === 'INCOME' ? last.incomePersonId : last.expensePersonId;
  if (remembered && active.some((p) => p.id === remembered)) return remembered;
  return active.length === 1 ? active[0].id : '';
}

function defaultPayment(): string {
  const last = readLastChoices().paymentMethod;
  return last && PAYMENT_METHODS.some((m) => m.value === last) ? last : '';
}

/** Yeni kayıt formunun başlangıcı: son seçilen kişi ve ödeme yöntemi hatırlanır */
export function newTransactionValues(type: TransactionType, people: PersonItem[]): TransactionFormValues {
  return {
    type,
    title: '',
    amountText: '',
    dateText: null,
    categoryId: '',
    personId: defaultPerson(type, people),
    paymentMethod: type === 'EXPENSE' ? defaultPayment() : '',
    description: '',
  };
}

const ERROR_ORDER: (keyof TransactionFieldErrors)[] = [
  'amount',
  'categoryId',
  'personId',
  'paymentMethod',
  'date',
  'title',
  'description',
];

type Props = {
  mode: 'add' | 'edit';
  initial: TransactionFormValues;
  transactionId?: string;
  categories: CategoryItem[];
  people: PersonItem[];
  onSaved?: () => void;
  onCancel?: () => void;
};

export function TransactionForm({ mode, initial, transactionId, categories, people, onSaved, onCancel }: Props) {
  const uid = useId();
  const fieldId = (name: string) => `${uid}-${name}`;
  const today = useToday();
  const amountRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<TransactionFieldErrors>({});
  const [pending, setPending] = useState(false);

  const isIncome = values.type === 'INCOME';
  const shownDate = values.dateText ?? formatDateTR(today);
  const typeCategories = categories.filter(
    (c) => c.type === values.type && (c.isActive || c.id === initial.categoryId),
  );
  const selectablePeople = people.filter((p) => p.isActive || p.id === initial.personId);
  const selectedCategory = categories.find((c) => c.id === values.categoryId);

  function set<K extends keyof TransactionFormValues>(key: K, value: TransactionFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    const errorKey = (key === 'amountText' ? 'amount' : key === 'dateText' ? 'date' : key) as keyof TransactionFieldErrors;
    setErrors((current) => {
      if (!current[errorKey] && !(key === 'categoryId' && current.title)) return current;
      // Ad boşsa kategori adı kullanılır: kategori seçilince addaki hata da kalkar
      return { ...current, [errorKey]: undefined, ...(key === 'categoryId' ? { title: undefined } : {}) };
    });
  }

  function changeType(type: TransactionType) {
    if (type === values.type) return;
    setValues((current) => ({
      ...current,
      type,
      categoryId: '',
      personId: mode === 'add' ? defaultPerson(type, people) || current.personId : current.personId,
      paymentMethod: type === 'EXPENSE' && !current.paymentMethod ? defaultPayment() : current.paymentMethod,
    }));
    setErrors({});
  }

  function tidyAmount() {
    const kurus = parseAmountToKurus(values.amountText);
    if (kurus !== null && kurus > 0) setValues((current) => ({ ...current, amountText: kurusToInput(kurus) }));
  }

  function showErrors(fieldErrors: TransactionFieldErrors) {
    setErrors(fieldErrors);
    const first = ERROR_ORDER.find((key) => fieldErrors[key]);
    if (!first) return;
    const element = document.getElementById(fieldId(first));
    element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    element?.focus({ preventScroll: true });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const title = values.title.trim() || selectedCategory?.name || '';
    const result = validateTransactionInput({
      type: values.type,
      title,
      amount: values.amountText,
      date: parseTRDate(shownDate) ?? '',
      categoryId: values.categoryId,
      personId: values.personId,
      paymentMethod: isIncome ? '' : values.paymentMethod,
      description: values.description,
    });
    if (!result.ok) {
      const fieldErrors = { ...result.fieldErrors };
      // Ad isteğe bağlı: boşsa kategori adı yazılır, o yüzden yalnızca kategori hatası gösterilir
      if (!values.title.trim() && fieldErrors.categoryId) delete fieldErrors.title;
      showErrors(fieldErrors);
      return;
    }
    const data = result.data;
    setPending(true);
    try {
      if (mode === 'add') {
        const id = await createTransaction(data);
        saveLastChoices(
          isIncome
            ? { incomePersonId: data.personId }
            : { expensePersonId: data.personId, paymentMethod: data.paymentMethod ?? undefined },
        );
        toast.success(`${data.title} kaydedildi`, {
          description: `${isIncome ? '+' : '−'}${formatTL(data.amount)} · ${formatDateTR(data.date)}`,
          action: {
            label: 'Geri al',
            onClick: () => {
              deleteTransaction(id)
                .then(() => toast('Kayıt geri alındı.'))
                .catch((error: unknown) => toast.error(errorMessage(error)));
            },
          },
        });
        setValues((current) => ({ ...current, title: '', amountText: '', categoryId: '', description: '' }));
        setErrors({});
        amountRef.current?.focus();
        onSaved?.();
      } else if (transactionId) {
        await updateTransaction(transactionId, data);
        toast.success('Değişiklikler kaydedildi.');
        onSaved?.();
      }
    } catch (error) {
      if (error instanceof ServiceError && error.field) {
        showErrors({ [error.field]: error.message } as TransactionFieldErrors);
      } else {
        toast.error(errorMessage(error));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Segmented
        label="İşlem türü"
        value={values.type}
        onChange={changeType}
        className="flex w-full"
        options={[
          { value: 'EXPENSE', label: 'Gider', activeClass: 'text-expense-ink' },
          { value: 'INCOME', label: 'Gelir', activeClass: 'text-income-ink' },
        ]}
      />

      <Field label="Tutar" htmlFor={fieldId('amount')} error={errors.amount}>
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-2xl font-semibold text-slate-400"
          >
            ₺
          </span>
          <input
            ref={amountRef}
            id={fieldId('amount')}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            placeholder="0,00"
            value={values.amountText}
            onChange={(e) => set('amountText', e.target.value)}
            onBlur={tidyAmount}
            aria-invalid={errors.amount ? true : undefined}
            className={cn(inputClass, 'h-16 pl-11 text-3xl font-semibold tabular-nums')}
          />
        </div>
      </Field>

      <Field label="Kategori" error={errors.categoryId}>
        {typeCategories.length > 0 ? (
          <CategoryPicker
            id={fieldId('categoryId')}
            categories={typeCategories}
            value={values.categoryId}
            onChange={(id) => set('categoryId', id)}
            invalid={!!errors.categoryId}
          />
        ) : (
          <p className="text-sm text-slate-600">Bu türde açık kategori yok. Ayarlar’dan kategori ekleyin.</p>
        )}
      </Field>

      <Field label={isIncome ? 'Geliri alan kişi' : 'Harcamayı yapan kişi'} error={errors.personId}>
        <ChipGroup
          id={fieldId('personId')}
          label={isIncome ? 'Geliri alan kişi' : 'Harcamayı yapan kişi'}
          value={values.personId}
          options={selectablePeople.map((p) => ({ value: p.id, label: p.name }))}
          onChange={(id) => set('personId', id)}
          invalid={!!errors.personId}
        />
      </Field>

      {!isIncome && (
        <Field label="Ödeme yöntemi" error={errors.paymentMethod}>
          <ChipGroup
            id={fieldId('paymentMethod')}
            label="Ödeme yöntemi"
            value={values.paymentMethod as PaymentMethod | ''}
            options={PAYMENT_METHODS}
            onChange={(method) => set('paymentMethod', method)}
            invalid={!!errors.paymentMethod}
          />
        </Field>
      )}

      <Field label="Tarih" htmlFor={fieldId('date')} error={errors.date}>
        <DateField
          id={fieldId('date')}
          text={shownDate}
          today={today}
          onTextChange={(text) => set('dateText', text)}
          invalid={!!errors.date}
        />
      </Field>

      <Field
        label={isIncome ? 'Gelir adı' : 'Harcama adı'}
        optional
        htmlFor={fieldId('title')}
        error={errors.title}
        hint={
          selectedCategory
            ? `Boş bırakırsan “${selectedCategory.name}” yazılır.`
            : 'Boş bırakırsan kategori adı yazılır.'
        }
      >
        <Input
          id={fieldId('title')}
          value={values.title}
          onChange={(e) => set('title', e.target.value)}
          maxLength={120}
          placeholder={selectedCategory?.name ?? (isIncome ? 'Ör. Aralık maaşı' : 'Ör. Haftalık market')}
          aria-invalid={errors.title ? true : undefined}
        />
      </Field>

      <Field label="Açıklama" optional htmlFor={fieldId('description')} error={errors.description}>
        <Textarea
          id={fieldId('description')}
          rows={2}
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          maxLength={500}
          aria-invalid={errors.description ? true : undefined}
        />
      </Field>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 -mb-4 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:m-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <div className="flex gap-2 sm:justify-end">
          {onCancel && (
            <Button variant="secondary" size="lg" onClick={onCancel} disabled={pending}>
              Vazgeç
            </Button>
          )}
          <Button type="submit" size="lg" pending={pending} className="flex-1 sm:min-w-44 sm:flex-none">
            {mode === 'add' ? 'Kaydet' : 'Değişiklikleri kaydet'}
          </Button>
        </div>
      </div>
    </form>
  );
}
