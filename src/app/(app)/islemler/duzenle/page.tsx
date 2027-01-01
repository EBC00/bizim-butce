import type { Metadata } from 'next';
import { Suspense } from 'react';
import { EditView } from '@/components/transactions/edit-view';

export const metadata: Metadata = { title: 'Kaydı düzenle' };

export default function EditTransactionPage() {
  return (
    <Suspense>
      <EditView />
    </Suspense>
  );
}
