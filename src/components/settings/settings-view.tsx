'use client';
import { Share, SquarePlus, Smartphone } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/misc';
import { usePlatform } from '@/lib/client';
import { BackupSection } from './backup-section';
import { CategoriesSection } from './categories-section';
import { PeopleSection } from './people-section';
import { ShareSection } from './share-section';
import { SecuritySection } from './security-section';

const SECTIONS = [
  { href: '#paylasim', label: 'Görüntüleme linki' },
  { href: '#kategoriler', label: 'Kategoriler' },
  { href: '#kisiler', label: 'Kişiler' },
  { href: '#guvenlik', label: 'PIN' },
  { href: '#yedek', label: 'Yedek' },
  { href: '#iphone', label: 'iPhone' },
];

export function SettingsView() {
  return (
    <div>
      <PageHeader title="Ayarlar" />
      <nav aria-label="Ayar bölümleri" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">
        {SECTIONS.map((s) => (
          <a
            key={s.href}
            href={s.href}
            className="shrink-0 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400"
          >
            {s.label}
          </a>
        ))}
      </nav>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <ShareSection />
        </div>
        <div className="space-y-5">
          <CategoriesSection />
        </div>
        <div className="space-y-5">
          <PeopleSection />
          <SecuritySection />
        </div>
        <div className="lg:col-span-2">
          <BackupSection />
        </div>
        <div className="lg:col-span-2">
          <IphoneSection />
        </div>
      </div>
      <p className="mt-8 text-center text-xs text-slate-400">Bizim Bütçe</p>
    </div>
  );
}

function IphoneSection() {
  const platform = usePlatform();
  return (
    <Card id="iphone" className="scroll-mt-24">
      <CardHeader
        title="iPhone’da uygulama gibi kullan"
        description="Ana ekrandaki simgeye dokununca doğrudan “Yeni kayıt” ekranı açılır: tutarı yaz, kategoriye dokun, Kaydet."
      />
      {platform === 'ios-app' ? (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <Smartphone className="size-4" aria-hidden />
          Şu an ana ekrandaki uygulamadan kullanıyorsun.
        </p>
      ) : (
        <ol className="space-y-3 text-sm text-slate-700">
          <li className="flex gap-3">
            <Step n={1} />
            <span>
              iPhone’da <strong>Safari</strong> ile bu sitenin <strong>Yeni kayıt</strong> sayfasını aç (alttaki
              <strong> +</strong> düğmesi).
            </span>
          </li>
          <li className="flex gap-3">
            <Step n={2} />
            <span className="flex flex-wrap items-center gap-1">
              Alttaki <Share className="inline size-4" aria-label="Paylaş" /> <strong>Paylaş</strong> düğmesine dokun.
            </span>
          </li>
          <li className="flex gap-3">
            <Step n={3} />
            <span className="flex flex-wrap items-center gap-1">
              <SquarePlus className="inline size-4" aria-hidden /> <strong>Ana Ekrana Ekle</strong>’yi seç, sonra{' '}
              <strong>Ekle</strong>.
            </span>
          </li>
          <li className="flex gap-3">
            <Step n={4} />
            <span>
              Simgeden açıp kurulumu orada yap (ya da Safari’de aldığın yedeği orada geri yükle). iPhone, ana ekran
              uygulamasının verilerini Safari’den ayrı tutar.
            </span>
          </li>
          <li className="flex gap-3">
            <Step n={5} />
            <span>
              PIN’i girerken <strong>Bu cihazda hatırla</strong>’yı işaretle; telefonunda her kayıtta PIN sorulmaz.
            </span>
          </li>
        </ol>
      )}
    </Card>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
      {n}
    </span>
  );
}
