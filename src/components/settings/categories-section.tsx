'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { AdminNote } from '@/components/admin/admin-only';
import { useAdmin } from '@/components/admin/admin-provider';
import { Button, IconButton } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/field';
import { ConfirmDialog, Modal } from '@/components/ui/modal';
import { Badge, Skeleton } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import {
  createCategory,
  deleteCategory,
  listCategories,
  setCategoryActive,
  updateCategory,
  type CategoryItem,
} from '@/data/categories';
import { errorMessage } from '@/data/errors';
import { CATEGORY_ICONS, CATEGORY_ICON_KEYS, CategoryIcon } from '@/lib/category-icons';
import { cn } from '@/lib/cn';
import type { TransactionType } from '@/lib/constants';

type Editing = { mode: 'add'; type: TransactionType } | { mode: 'edit'; category: CategoryItem };

export function CategoriesSection() {
  const { isAdmin } = useAdmin();
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toDelete, setToDelete] = useState<CategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const categories = useLiveQuery(() => listCategories({ includeInactive: true, withCounts: true }), []);
  const shown = (categories ?? []).filter((c) => c.type === type);

  async function toggleActive(category: CategoryItem) {
    try {
      await setCategoryActive(category.id, !category.isActive);
      toast.success(category.isActive ? `“${category.name}” gizlendi.` : `“${category.name}” tekrar görünür.`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteCategory(toDelete.id);
      toast.success(`“${toDelete.name}” silindi.`);
      setToDelete(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card id="kategoriler" className="scroll-mt-24">
      <CardHeader
        title="Kategoriler"
        description="Gizlenen kategori yeni kayıtta çıkmaz; eski kayıtlar ve raporlar korunur."
        action={
          isAdmin ? (
            <Button size="sm" onClick={() => setEditing({ mode: 'add', type })}>
              <Plus /> Ekle
            </Button>
          ) : null
        }
      />
      <Segmented
        label="Kategori türü"
        size="sm"
        value={type}
        onChange={setType}
        className="mb-3"
        options={[
          { value: 'EXPENSE', label: 'Gider' },
          { value: 'INCOME', label: 'Gelir' },
        ]}
      />
      {!categories ? (
        <Skeleton className="h-64" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {shown.map((category) => (
            <li key={category.id} className="flex items-center gap-3 py-2.5">
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600',
                  !category.isActive && 'opacity-50',
                )}
              >
                <CategoryIcon icon={category.icon} className="size-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn('truncate font-medium', category.isActive ? 'text-slate-900' : 'text-slate-500')}>
                  {category.name}
                </p>
                <p className="text-sm text-slate-500">
                  {category.transactionCount > 0 ? `${category.transactionCount} kayıt` : 'Kayıt yok'}
                </p>
              </div>
              {!category.isActive && <Badge>Gizli</Badge>}
              {isAdmin && (
                <div className="flex shrink-0">
                  <IconButton label={`${category.name} düzenle`} onClick={() => setEditing({ mode: 'edit', category })}>
                    <Pencil />
                  </IconButton>
                  <IconButton
                    label={category.isActive ? `${category.name} gizle` : `${category.name} göster`}
                    onClick={() => toggleActive(category)}
                  >
                    {category.isActive ? <EyeOff /> : <Eye />}
                  </IconButton>
                  <IconButton label={`${category.name} sil`} onClick={() => setToDelete(category)}>
                    <Trash2 />
                  </IconButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <AdminNote text="Kategori eklemek ve düzenlemek için yönetici girişi gerekir." />

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.mode === 'edit' ? 'Kategoriyi düzenle' : editing?.type === 'INCOME' ? 'Yeni gelir kategorisi' : 'Yeni gider kategorisi'}
      >
        {editing && (
          <CategoryForm
            key={editing.mode === 'edit' ? editing.category.id : `new-${editing.type}`}
            editing={editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        pending={deleting}
        confirmDisabled={(toDelete?.transactionCount ?? 0) > 0}
        title={`“${toDelete?.name ?? ''}” silinsin mi?`}
        confirmLabel="Evet, sil"
        description={
          (toDelete?.transactionCount ?? 0) > 0
            ? `Bu kategoride ${toDelete?.transactionCount} kayıt var, o yüzden silinemez. Yeni kayıtlarda çıkmasın istiyorsan gizleyebilirsin.`
            : 'Bu kategoride kayıt yok. Silinen kategori geri getirilemez.'
        }
      >
        {toDelete && toDelete.transactionCount > 0 && (
          <Button
            variant="secondary"
            onClick={() => {
              const target = toDelete;
              setToDelete(null);
              if (target.isActive) void toggleActive(target);
            }}
            disabled={!toDelete.isActive}
          >
            <EyeOff /> {toDelete.isActive ? 'Bunun yerine gizle' : 'Zaten gizli'}
          </Button>
        )}
      </ConfirmDialog>
    </Card>
  );
}

function CategoryForm({ editing, onDone }: { editing: Editing; onDone: () => void }) {
  const uid = useId();
  const initial = editing.mode === 'edit' ? editing.category : null;
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? 'tag');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      if (editing.mode === 'edit') {
        await updateCategory(editing.category.id, { name, icon });
        toast.success('Kategori güncellendi.');
      } else {
        await createCategory({ type: editing.type, name, icon });
        toast.success('Kategori eklendi.');
      }
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Kategori adı" htmlFor={`${uid}-name`} error={error}>
        <Input
          id={`${uid}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoFocus
          data-autofocus
          aria-invalid={error ? true : undefined}
        />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-800">Simge</legend>
        <div role="radiogroup" aria-label="Simge" className="grid max-h-56 grid-cols-6 gap-1.5 overflow-y-auto sm:grid-cols-8">
          {CATEGORY_ICON_KEYS.map((key) => {
            const active = key === icon;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={CATEGORY_ICONS[key].label}
                title={CATEGORY_ICONS[key].label}
                onClick={() => setIcon(key)}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-lg border transition-colors',
                  active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-400',
                )}
              >
                <CategoryIcon icon={key} className="size-5" />
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone} disabled={pending}>
          Vazgeç
        </Button>
        <Button type="submit" pending={pending}>
          Kaydet
        </Button>
      </div>
    </form>
  );
}
