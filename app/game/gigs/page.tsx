'use client';
import { useState } from 'react';
import { gigs } from '@/data/catalog';
import { gigAllowed, gigFee, MAX_GROUP_GIGS, MAX_SOLO_GIGS, plannedIncome } from '@/engine/gigs';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Logo } from '@/ui/game/assets';
import { Card, PageTitle, Portrait, PxIcon, Tag, useGameT } from '@/ui/game/kit';

/** Kerja berbayar: pilih job promosi untuk grup (maks 2) atau idol solo (maks 1) setiap minggu. */
export default function GigsPage() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const me = s.player_agency_id;
  const groups = Object.values(s.groups).filter((g) => g.agency_id === me && g.status === 'active');
  const idols = Object.values(s.idols).filter((i) => i.agency_id === me && (i.status === 'active' || i.status === 'trainee'));
  const [kind, setKind] = useState<'group' | 'solo'>(groups.length ? 'group' : 'solo');
  const [gid, setGid] = useState(groups[0]?.id ?? '');
  const [iid, setIid] = useState(idols[0]?.id ?? '');
  const id = kind === 'group' ? gid : iid;
  const plan = s.gig_plan?.[kind]?.[id] ?? [];
  const max = kind === 'group' ? MAX_GROUP_GIGS : MAX_SOLO_GIGS;
  const list = gigs()
    .filter((g) => g.mode === 'both' || g.mode === kind)
    .map((g) => ({ g, fee: id ? gigFee(s, kind, id, g) : 0, why: id ? gigAllowed(s, kind, id, g) : 'err.notFound' }))
    .sort((a, b) => a.fee - b.fee);
  const total = plannedIncome(s);
  const toggle = (g: string) => dispatch({ type: 'set_gigs', kind, id, gigs: plan.includes(g) ? plan.filter((x) => x !== g) : [...plan, g].slice(-max) });
  const nameOf = (k: 'group' | 'solo', x: string) => (k === 'group' ? s.groups[x]?.name : s.idols[x]?.stage_name) ?? '?';
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="money" right={<Tag tone="gold">+{money(total)}</Tag>}>{t('gigs.title')}</PageTitle>
      <p className="flex items-center gap-2 text-sm text-lilac"><PxIcon name="calendar" /> {t('gigs.info', { g: MAX_GROUP_GIGS, s: MAX_SOLO_GIGS })}</p>
      <div className="grid grid-cols-2 gap-1" role="tablist">
        {(['group', 'solo'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={kind === k} className={`flex min-h-12 items-center justify-center gap-2 border-2 font-bold ${kind === k ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setKind(k)} data-testid={`gigs-${k}`}>
            <PxIcon name={k === 'group' ? 'fans' : 'user'} scale={2} /> {t(`gigs.${k}`)}
          </button>
        ))}
      </div>
      {kind === 'group' ? (
        groups.length ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {groups.map((g) => {
              const n = s.gig_plan?.group?.[g.id]?.length ?? 0;
              return (
                <button key={g.id} className={`flex shrink-0 items-center gap-2 border-2 p-1.5 ${gid === g.id ? 'border-gold bg-violet' : 'border-violet bg-night'}`} onClick={() => setGid(g.id)}>
                  <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />
                  {n > 0 && <Tag tone="mint">{n}/{MAX_GROUP_GIGS}</Tag>}
                </button>
              );
            })}
          </div>
        ) : <p className="text-lilac">{t('collab.needActive')}</p>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {idols.map((i) => {
            const n = s.gig_plan?.solo?.[i.id]?.length ?? 0;
            return (
              <button key={i.id} className={`flex shrink-0 flex-col items-center border-2 p-1 ${iid === i.id ? 'border-gold bg-violet' : 'border-violet bg-night'}`} onClick={() => setIid(i.id)}>
                <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                <span className="text-xs">{i.stage_name}</span>
                {n > 0 && <span className="text-xs text-mint">✓</span>}
              </button>
            );
          })}
        </div>
      )}
      {id && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {list.map(({ g, fee, why }) => {
            const on = plan.includes(g.id);
            const ok = !why || on;
            return (
              <button key={g.id} className={`flex items-start gap-2 border-2 p-2 text-left transition-transform active:scale-[0.98] ${on ? 'border-gold bg-violet' : 'border-violet bg-night'} ${ok ? '' : 'opacity-50'}`} disabled={!ok} aria-pressed={on} onClick={() => toggle(g.id)} data-testid={`gig-${g.id}`}>
                <PxIcon name={why === 'err.locked' ? 'lock' : g.icon} scale={2} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 font-bold">{on ? '✓ ' : ''}{t(`gig.${g.id}`, { name: '' }).replace(/ · $/, '')}</span>
                  <span className="mt-0.5 flex flex-wrap gap-1 text-xs">
                    <Tag tone="gold">+{money(fee)}</Tag>
                    <Tag>−{g.stamina} {t('cond.stamina')}</Tag>
                    <Tag tone="sky">{t(`stat.${g.stat}`)}</Tag>
                    <Tag tone={g.mode === 'both' ? 'mint' : 'violet'}>{t(`gigs.mode.${g.mode}`)}</Tag>
                  </span>
                  {why && !on && <span className="mt-0.5 block text-xs text-ruby">{why === 'err.locked' ? `Lv ${g.level}` : why === 'err.gigFame' ? t('gigs.needFans', { n: num(g.min_pop) }) : t(why)}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {(s.gig_log ?? []).length > 0 && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('gigs.history')}</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {s.gig_log!.slice(0, 10).map((l, k) => (
              <li key={k} className="flex items-center gap-2 border-l-4 border-gold bg-night/50 px-2 py-1">
                <PxIcon name={l.kind === 'group' ? 'fans' : 'user'} />
                <span className="min-w-0 flex-1 truncate">{nameOf(l.kind, l.id)} · {t(`gig.${l.gig}`, { name: '' }).replace(/ · $/, '')}{l.great ? ' ★' : ''}</span>
                <b className="text-mint">+{money(l.fee)}</b>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
