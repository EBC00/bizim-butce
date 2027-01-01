import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TransactionsView } from '@/components/transactions/transactions-view';

export const metadata: Metadata = { title: 'İşlemler' };

export default function TransactionsPage() {
  return (
    <Suspense>
      <TransactionsView />
    </Suspense>
  );
}
