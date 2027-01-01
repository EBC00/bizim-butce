import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AddView } from '@/components/transactions/add-view';

export const metadata: Metadata = { title: 'Yeni kayıt' };

export default function NewTransactionPage() {
  return (
    <Suspense>
      <AddView />
    </Suspense>
  );
}
