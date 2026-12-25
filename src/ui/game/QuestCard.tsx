'use client';
import { FACILITIES, type GameState } from '@/engine';
import { balance } from '@/engine/core';
import { facilityCost } from '@/engine/finance';
import { useGame } from '@/game/store';
import { PxIcon, useGameT } from './kit';

/** Target berikutnya: ruangan termurah yang bisa dinaikkan. Ketuk = buka ruangannya. */
export function QuestCard({ s }: { s: GameState }) {
  const { t } = useGameT();
  const a = s.agencies[s.player_agency_id]!;
  const room = FACILITIES.filter((f) => a.facilities[f] < balance.facility_max_level).sort((x, y) => facilityCost(a.facilities[x]) - facilityCost(a.facilities[y]))[0];
  if (!room) return null;
  const cost = facilityCost(a.facilities[room]);
  const pct = Math.max(0, Math.min(100, (a.money / cost) * 100));
  return (
    <button className="px-quest flex min-h-11 max-w-[10.25rem] items-center gap-1.5 px-2 text-left" onClick={() => useGame.getState().selectRoom(room)} aria-label={t('quest.room', { room: t(`fac.${room}`), n: a.facilities[room] + 1 })} data-testid="quest">
      <PxIcon name={pct >= 100 ? 'arrow-up' : 'star'} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm leading-tight font-bold">{t(`fac.${room}`)}</span>
        <span className="flex items-center gap-1 text-xs leading-tight"><span className="h-1.5 flex-1 bg-[#1b1429]/25" aria-hidden><span className="block h-full bg-[#2fa35b]" style={{ width: `${pct}%` }} /></span>Lv {a.facilities[room]} → {a.facilities[room] + 1}</span>
      </span>
    </button>
  );
}
