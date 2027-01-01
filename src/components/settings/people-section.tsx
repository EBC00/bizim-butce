'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { Pencil, Trash2, UserCheck, UserMinus, UserPlus } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { AdminNote } from '@/components/admin/admin-only';
import { useAdmin } from '@/components/admin/admin-provider';
import { Button, IconButton } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/field';
import { ConfirmDialog, Modal } from '@/components/ui/modal';
import { Badge, Skeleton } from '@/components/ui/misc';
import { errorMessage } from '@/data/errors';
import { createPerson, deletePerson, listPeople, renamePerson, setPersonActive, type PersonItem } from '@/data/people';
import { cn } from '@/lib/cn';

export function PeopleSection() {
  const { isAdmin } = useAdmin();
  const [editing, setEditing] = useState<PersonItem | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<PersonItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const people = useLiveQuery(() => listPeople({ includeInactive: true, withCounts: true }), []);
  const activeCount = (people ?? []).filter((p) => p.isActive).length;

  async function toggleActive(person: PersonItem) {
    try {
      await setPersonActive(person.id, !person.isActive);
      toast.success(person.isActive ? `${person.name} pasif yapıldı.` : `${person.name} tekrar aktif.`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deletePerson(toDelete.id);
      toast.success(`${toDelete.name} silindi.`);
      setToDelete(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  const blocked = (toDelete?.transactionCount ?? 0) > 0;

  return (
    <Card id="kisiler" className="scroll-mt-24">
      <CardHeader
        title="Kişiler"
        description="Geliri alan ve harcamayı yapan kişiler."
        action={
          isAdmin ? (
            <Button size="sm" onClick={() => setEditing('new')}>
              <UserPlus /> Ekle
            </Button>
          ) : null
        }
      />
      {!people ? (
        <Skeleton className="h-32" />
      ) : people.length === 0 ? (
        <p className="py-4 text-sm text-slate-600">Henüz kişi yok.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {people.map((person) => (
            <li key={person.id} className="flex items-center gap-3 py-2.5">
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-50 font-semibold text-teal-800',
                  !person.isActive && 'opacity-50',
                )}
                aria-hidden
              >
                {person.name.slice(0, 1).toLocaleUpperCase('tr-TR')}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn('truncate font-medium', person.isActive ? 'text-slate-900' : 'text-slate-500')}>
                  {person.name}
                </p>
                <p className="text-sm text-slate-500">
                  {person.transactionCount > 0 ? `${person.transactionCount} kayıt` : 'Kayıt yok'}
                </p>
              </div>
              {!person.isActive && <Badge>Pasif</Badge>}
              {isAdmin && (
                <div className="flex shrink-0">
                  <IconButton label={`${person.name} adını değiştir`} onClick={() => setEditing(person)}>
                    <Pencil />
                  </IconButton>
                  <IconButton
                    label={person.isActive ? `${person.name} pasif yap` : `${person.name} aktif yap`}
                    onClick={() => toggleActive(person)}
                    disabled={person.isActive && activeCount <= 1}
                  >
                    {person.isActive ? <UserMinus /> : <UserCheck />}
                  </IconButton>
                  <IconButton label={`${person.name} sil`} onClick={() => setToDelete(person)}>
                    <Trash2 />
                  </IconButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <AdminNote text="Kişi eklemek ve düzenlemek için yönetici girişi gerekir." />

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Yeni kişi' : 'Adı değiştir'}
      >
        {editing && (
          <PersonForm key={editing === 'new' ? 'new' : editing.id} person={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
        )}
      </Modal>

      <ConfirmDialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        pending={deleting}
        confirmDisabled={blocked}
        title={`${toDelete?.name ?? ''} silinsin mi?`}
        confirmLabel="Evet, sil"
        description={
          blocked
            ? `${toDelete?.name} adına ${toDelete?.transactionCount} kayıt var, o yüzden silinemez. Yeni kayıtlarda çıkmasın istiyorsan pasif yapabilirsin.`
            : 'Bu kişiye ait kayıt yok. Silinen kişi geri getirilemez.'
        }
      />
    </Card>
  );
}

function PersonForm({ person, onDone }: { person: PersonItem | null; onDone: () => void }) {
  const uid = useId();
  const [name, setName] = useState(person?.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      if (person) {
        await renamePerson(person.id, name);
        toast.success('Ad güncellendi.');
      } else {
        await createPerson(name);
        toast.success(`${name.trim()} eklendi.`);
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
      <Field label="Ad" htmlFor={`${uid}-name`} error={error}>
        <Input
          id={`${uid}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoFocus
          data-autofocus
          autoComplete="off"
          aria-invalid={error ? true : undefined}
        />
      </Field>
      <div className="flex justify-end gap-2">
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
