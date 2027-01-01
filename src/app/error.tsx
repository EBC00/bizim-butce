'use client';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const name = error instanceof Error ? error.name : '';
  const storageProblem = /MissingAPI|InvalidState|Open|Database|Quota|Security|Unknown/i.test(name);
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
          <TriangleAlert className="size-6" aria-hidden />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">Bir sorun oluştu</h1>
        <p className="mt-2 text-sm text-slate-600">
          {storageProblem
            ? 'Tarayıcının veri deposu açılamadı. Gizli/özel sekmede olabilirsin ya da tarayıcı site verilerini engelliyor olabilir. Normal bir sekmede tekrar dene.'
            : 'Beklenmeyen bir hata oluştu. Kayıtların silinmedi; sayfayı yenileyip tekrar dene.'}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button onClick={() => retry()}>Tekrar dene</Button>
          <Button variant="secondary" onClick={() => window.location.reload()}>
            Sayfayı yenile
          </Button>
        </div>
      </div>
    </div>
  );
}
