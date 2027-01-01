'use client';
import { useLinkStatus } from 'next/link';
import { createPortal } from 'react-dom';

/** Link içinde kullanılır: sayfa gecikirse ekranın üstünde ilerleme çizgisi gösterir */
export function LinkPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <div role="status" className="link-pending">
      <span className="sr-only">Yükleniyor</span>
    </div>,
    document.body,
  );
}
