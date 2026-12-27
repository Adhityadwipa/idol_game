'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useGame } from '@/game/store';
import { Card, PxIcon, useGameT } from '@/ui/game/kit';
import { LivePanels } from '@/ui/game/LivePanels';

/** Onboarding 3 minggu pertama (SPEC §15.3). */
function Onboarding() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const [hidden, setHidden] = useState(() => typeof window !== 'undefined' && window.localStorage.getItem(`kas-tut-${s.seed}`) === '1');
  if (hidden) return null;
  const trainees = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && i.status === 'trainee');
  const steps = [
    { done: trainees.length >= 3, key: 'tut.recruit', href: '/game/idols' },
    { done: trainees.length > 0 && trainees.some((i) => i.activity !== 'vocal'), key: 'tut.schedule', href: '/game/schedule' },
    { done: s.week > 4, key: 'tut.week', href: '/game' },
  ];
  const next = steps.find((x) => !x.done);
  // panduan selesai & sudah lewat masa awal → tidak menutupi gedung lagi
  if (!next && s.week > 6) return null;
  const hide = () => {
    window.localStorage.setItem(`kas-tut-${s.seed}`, '1');
    setHidden(true);
  };
  return (
    // satu langkah saja: panduan tidak boleh menutupi gedung
    <Card className="max-w-sm">
      <div className="flex items-center gap-2">
        <PxIcon name={next ? 'arrow-up' : 'check'} />
        {next ? (
          <Link href={next.href} className="flex-1 underline">{steps.indexOf(next) + 1}/{steps.length} · {t(next.key)}</Link>
        ) : (
          <p className="flex-1 text-mint">{t('tut.done')}</p>
        )}
        <button className="px-btn secondary" aria-label={t('tut.hide')} onClick={hide}>✕</button>
      </div>
    </Card>
  );
}

export default function BuildingPage() {
  // Gedung sendiri dirender oleh GameShell agar tetap hidup di balik panel menu.
  return <div className="flex flex-col gap-2"><Onboarding /><LivePanels /></div>;
}
