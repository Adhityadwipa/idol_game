'use client';
import { useT } from './settings';

/** Halaman /dev hanya aktif di mode development (atau bila diaktifkan eksplisit untuk review). */
export function devPagesEnabled(): boolean {
  return process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_ENABLE_DEV_PAGES === '1';
}

export function DevGate({ children }: { children: React.ReactNode }) {
  const t = useT();
  if (!devPagesEnabled()) return <p className="p-6">{t('dev.disabled')}</p>;
  return <>{children}</>;
}
