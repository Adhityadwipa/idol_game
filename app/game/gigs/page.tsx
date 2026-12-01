'use client';
import { gigById, gigFee, plannedIncome } from '@/engine/gigs';
import { idolTag } from '@/engine/idol';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { PromoOffers } from '@/ui/game/PromoOffers';

/** Kerja berbayar: tawaran job yang masuk (grup & solo), jadwal minggu ini, dan riwayat honor. */
export default function GigsPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const total = plannedIncome(s);
  const nameOf = (k: 'group' | 'solo', x: string) => (k === 'group' ? s.groups[x]?.name : (s.idols[x] ? idolTag(s, s.idols[x]) : undefined)) ?? '?';
  const planned = (['group', 'solo'] as const).flatMap((kind) => Object.entries(s.gig_plan?.[kind] ?? {}).flatMap(([id, list]) => list.map((g) => ({ kind, id, g }))));
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="money" right={<Tag tone="gold">+{money(total)}</Tag>}>{t('gigs.title')}</PageTitle>
      <p className="flex items-center gap-2 text-sm text-lilac"><PxIcon name="news" /> {t('gigs.offerInfo')}</p>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('po.title')}</h2>
        <PromoOffers s={s} />
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('gigs.thisWeek')}</h2>
        {planned.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {planned.map(({ kind, id, g }) => {
              const gig = gigById(g);
              if (!gig) return null;
              return (
                <li key={`${kind}${id}${g}`} className="flex items-center gap-2 border-l-4 border-mint bg-night/50 px-2 py-1">
                  <PxIcon name={gig.icon} />
                  <span className="min-w-0 flex-1 truncate"><b>{nameOf(kind, id)}</b> · {t(`gig.${g}`)}</span>
                  <b className="text-gold">+{money(gigFee(s, kind, id, gig))}</b>
                  <button className="px-btn secondary" aria-label={t('common.cancel')} onClick={() => dispatch({ type: 'set_gigs', kind, id, gigs: (s.gig_plan?.[kind]?.[id] ?? []).filter((x) => x !== g) })}>✕</button>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-lilac">{t('gigs.noneThisWeek')}</p>}
      </Card>
      {(s.gig_log ?? []).length > 0 && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('gigs.history')}</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {s.gig_log!.slice(0, 10).map((l, k) => (
              <li key={k} className="flex items-center gap-2 border-l-4 border-gold bg-night/50 px-2 py-1">
                <PxIcon name={l.kind === 'group' ? 'fans' : 'user'} />
                <span className="min-w-0 flex-1 truncate">{nameOf(l.kind, l.id)} · {t(`gig.${l.gig}`)}{l.great ? ' ★' : ''}</span>
                <b className="text-mint">+{money(l.fee)}</b>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
