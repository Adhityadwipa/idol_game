'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useGame } from '@/game/store';
import { GameShell } from '@/ui/game/Shell';
import { loadOverrides } from '@/sprites/overrides';
import { useT } from '@/ui/settings';
import type { Slot } from '@/game/client';

export default function GameLayout({ children }: { children: React.ReactNode }) {
  const t = useT();
  const router = useRouter();
  const state = useGame((s) => s.state);
  const open = useGame((s) => s.open);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadOverrides();
      if (!useGame.getState().state) {
        const last = Number(window.localStorage.getItem('kas-last-slot') ?? 0) as Slot;
        if (!last || !(await open(last))) {
          router.replace('/');
          return;
        }
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, router]);
  if (!ready || !state) return <p className="p-6">{t('common.loading')}</p>;
  return <GameShell>{children}</GameShell>;
}
