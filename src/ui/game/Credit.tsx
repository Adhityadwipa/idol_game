'use client';
import type { GameState, Group, Idol } from '@/engine';
import { outfitSprite } from '@/engine/style';
import { Logo } from './assets';
import { Portrait, useGameT } from './kit';

/** Grup utama idol (grup/solo yang masih aktif; unit & proyek dinomorduakan). */
export function mainGroup(s: GameState, i: Idol): Group | undefined {
  const gs = i.group_ids.map((id) => s.groups[id]).filter((g): g is Group => !!g && g.status !== 'disbanded');
  return gs.find((g) => g.type === 'group') ?? gs.find((g) => g.type === 'solo') ?? gs[0];
}

/**
 * Kredit siapa yang dituju / siapa yang menawarkan: foto idol (atau logo grup), nama idol, logo + nama grup,
 * dan nama agensi bila bukan agensi kita.
 */
export function Credit({ s, idolId, groupId, label, compact }: { s: GameState; idolId?: string; groupId?: string; label?: string; compact?: boolean }) {
  const { t } = useGameT();
  const i = idolId ? s.idols[idolId] : undefined;
  const g = groupId ? s.groups[groupId] : i ? mainGroup(s, i) : undefined;
  if (!i && !g) return null;
  const ag = s.agencies[(g?.agency_id ?? i?.agency_id) ?? ''];
  const ours = ag?.id === s.player_agency_id;
  const sub = i ? (g && g.type !== 'solo' ? g.name : g?.type === 'solo' ? t('credit.solo') : i.status === 'trainee' ? t('credit.trainee') : '') : t('credit.members', { n: g!.member_ids.length });
  return (
    <div className={`flex min-w-0 items-center gap-2 border-2 px-1.5 py-1 ${ours ? 'border-gold/70 bg-pink/15' : 'border-sky/70 bg-sky/10'}`} data-testid="credit">
      {i ? <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={compact ? 1 : 2} /> : <Logo name={g!.name} color={g!.official_colors[0]!} style={g!.logo_style} scale={compact ? 1 : 2} />}
      <div className="min-w-0 leading-tight">
        {label && <span className="block text-[0.7rem] font-bold tracking-wide text-lilac uppercase">{label}</span>}
        <b className="block truncate">{i ? i.stage_name : g!.name}</b>
        <span className="flex min-w-0 items-center gap-1 text-xs text-lilac">
          {i && g && <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />}
          <span className="truncate">{[sub, ours ? t('credit.ours') : ag?.name].filter(Boolean).join(' · ')}</span>
        </span>
      </div>
    </div>
  );
}
