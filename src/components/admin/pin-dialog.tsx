'use client';
import { Modal } from '@/components/ui/modal';
import { PinForm } from './pin-form';

export function PinDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Yönetici girişi"
      description="Kayıt eklemek, düzenlemek ve silmek için PIN'ini gir."
    >
      <PinForm autoFocus onSuccess={onClose} />
    </Modal>
  );
}
