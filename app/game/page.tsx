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
  const allDone = steps.every((x) => x.done);
  // panduan selesai & sudah lewat masa awal → tidak menutupi gedung lagi
  if (allDone && s.week > 6) return null;
  const hide = () => {
    window.localStorage.setItem(`kas-tut-${s.seed}`, '1');
    setHidden(true);
  };
  return (
    <Card className="max-w-sm bg-plum/95">
      <div className="flex items-center gap-2">
        <PxIcon name="info" />
        <h2 className="flex-1 text-lg font-bold text-gold">{t('tut.title')}</h2>
        <button className="px-btn secondary" onClick={hide}>{t('tut.hide')}</button>
      </div>
      {allDone ? (
        <p className="mt-2 text-mint">{t('tut.done')}</p>
      ) : (
        <ol className="mt-2 space-y-1">
          {steps.map((x) => (
            <li key={x.key} className="flex items-center gap-2">
              <PxIcon name={x.done ? 'check' : 'arrow-up'} />
              <Link href={x.href} className={x.done ? 'text-lilac line-through' : 'underline'}>
                {t(x.key)}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export default function BuildingPage() {
  // Gedung sendiri dirender oleh GameShell agar tetap hidup di balik panel menu.
  return <div className="flex flex-col gap-2"><Onboarding /><LivePanels /></div>;
}
