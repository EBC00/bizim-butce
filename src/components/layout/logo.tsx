import { Wallet } from 'lucide-react';
import { cn } from '@/lib/cn';

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white', className)}
      aria-hidden
    >
      <Wallet className="size-[55%]" />
    </span>
  );
}

export function AppLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Yükleniyor">
      <Logo className="size-11 animate-pulse" />
    </div>
  );
}
