import { DevGate } from '@/ui/DevGate';

export default function DevLayout({ children }: { children: React.ReactNode }) {
  return <DevGate>{children}</DevGate>;
}
