import { AppShell } from '@/components/layout/app-shell';
import { SetupGate } from '@/components/layout/setup-gate';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SetupGate>
      <AppShell>{children}</AppShell>
    </SetupGate>
  );
}
