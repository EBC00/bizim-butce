'use client';
import { Share, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { IconButton } from '@/components/ui/button';
import { usePlatform } from '@/lib/client';
import { dismissInstallHint, isInstallHintDismissed } from '@/lib/preferences';

/** iPhone Safari'de: "bu ekranı ana ekrana ekle" ipucu (kapatılabilir) */
export function InstallHint() {
  const platform = usePlatform();
  const [hidden, setHidden] = useState(isInstallHintDismissed);
  if (platform !== 'ios-browser' || hidden) return null;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
      <Share className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium">Telefonuna uygulama gibi ekle</p>
        <p className="mt-1">
          Safari’de <strong>Paylaş</strong> düğmesine, sonra <strong>Ana Ekrana Ekle</strong>’ye dokun. Simgeye
          dokununca doğrudan bu ekran açılır.{' '}
          <Link href="/ayarlar/#iphone" className="font-medium text-teal-800 underline">
            Ayrıntılar
          </Link>
        </p>
      </div>
      <IconButton
        label="İpucunu kapat"
        className="-mr-2 -mt-2 text-teal-800 hover:bg-teal-100"
        onClick={() => {
          dismissInstallHint();
          setHidden(true);
        }}
      >
        <X />
      </IconButton>
    </div>
  );
}
