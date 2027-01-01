import { ButtonLink } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="max-w-sm text-center">
        <p className="text-sm font-medium text-teal-700">404</p>
        <h1 className="mt-1 text-lg font-semibold text-slate-900">Sayfa bulunamadı</h1>
        <p className="mt-2 text-sm text-slate-600">Aradığın sayfa yok ya da taşınmış.</p>
        <ButtonLink href="/" className="mt-5">
          Özete dön
        </ButtonLink>
      </div>
    </div>
  );
}
