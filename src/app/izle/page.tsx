import type { Metadata } from 'next';
import { OpenLinkView } from '@/components/share/open-link-view';

export const metadata: Metadata = { title: 'Görüntüleme' };

export default function OpenLinkPage() {
  return <OpenLinkView />;
}
