'use client';
import { ArtistGradeBadge } from '@/ui/game/rank';
import { TrendCard } from '@/ui/game/TrendCard';
import { BrandRepBody } from '@/ui/game/BrandRepArticle';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { calendar } from '@/engine';
import { members, groupType } from '@/engine/group';
import { fameRank, groupFans } from '@/engine/idol';
import { industryCalendar } from '@/engine/npc';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, Portrait, Tag, useGameT } from '@/ui/game/kit';
import { Logo } from '@/ui/game/assets';

function Industry() {
  const { t, num, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const q = useSearchParams();
  const [agencyId, setAgencyId] = useState<string | null>(q.get('agency'));
  const cal = industryCalendar(s);
  const agencies = Object.values(s.agencies).filter((a) => !a.is_player && a.tier !== 'overseas' && a.tier !== 'jp').sort((a, b) => b.reputation - a.reputation);
  const rivals = new Set(Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id).flatMap((g) => g.rival_ids));
  const sel = agencyId ? s.agencies[agencyId] : null;
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="news">{t('nav.industry')}</PageTitle>
      <TrendCard s={s} />
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('brep.title')}</h2>
        <BrandRepBody s={s} />
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('ind.calendar')}</h2>
        {cal.length ? (
          <ul className="grid gap-1 sm:grid-cols-2">
            {cal.map((p) => {
              const c = calendar(p.week);
              return (
                <li key={p.group_id + p.week} className="flex flex-wrap gap-2 bg-night/60 p-2">
                  <Tag tone="gold">{t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })}</Tag>
                  <b>{p.group}</b> <span className="text-lilac">{p.agency}</span> <Tag>{p.concept}</Tag>
                  {p.quality >= 75 && <Tag tone="ruby">{t('ind.strong')}</Tag>}
                  {rivals.has(p.group_id) && <Tag tone="pink">{t('ind.rival')}</Tag>}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-lilac">—</p>}
      </Card>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {agencies.map((a) => {
          const gs = Object.values(s.groups).filter((g) => g.agency_id === a.id && g.status !== 'disbanded');
          return (
            <button key={a.id} className={`px-panel p-3 text-left ${agencyId === a.id ? 'outline outline-4 outline-pink' : ''}`} onClick={() => setAgencyId(a.id)}>
              <div className="flex items-center gap-2"><span className="inline-block h-4 w-4" style={{ background: a.color }} /><b>{a.name}</b></div>
              <div className="text-sm text-lilac">{t(`ind.tier.${a.tier}`)} · {t(`ind.pers.${a.personality}`)} · Rep {a.reputation} · {gs.length} grup</div>
              <div className="text-sm">{a.bankrupt ? <span className="text-ruby">Bangkrut</span> : money(a.money)} · {t('ind.relation')} {a.relation}</div>
            </button>
          );
        })}
      </div>
      {sel && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{sel.name}</h2>
          <div className="flex flex-col gap-3">
            {Object.values(s.groups).filter((g) => g.agency_id === sel.id && g.status !== 'disbanded').map((g) => (
              <div key={g.id} className="bg-night/60 p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />
                  <Tag tone={g.status === 'active' ? 'mint' : 'gold'}>{t(`grp.status.${g.status}`)}</Tag>
                  <Tag tone={groupType(s, g) === 'boy' ? 'sky' : groupType(s, g) === 'girl' ? 'pink' : 'gold'}>{t(`gtype.${groupType(s, g)}`)}</Tag>
                  <Tag>{g.identity_concept}</Tag>
                  <Tag tone="sky">{num(groupFans(g))} · {t(`fame.${fameRank(groupFans(g), sel.reputation)}`)}</Tag>
                  <Tag tone="gold">🏆 {g.trophies}</Tag>
                  <ArtistGradeBadge s={s} g={g} />
                  {rivals.has(g.id) && <Tag tone="pink">{t('ind.rival')}</Tag>}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {members(s, g).map((m) => (
                    <div key={m.id} className="flex items-center gap-1 text-sm"><Portrait app={m.appearance} outfit={outfitSprite(m)} scale={1} /> {m.stage_name}</div>
                  ))}
                </div>
                <div className="mt-1 text-sm text-lilac">{g.release_ids.slice(-3).map((r) => s.releases[r]?.title).filter(Boolean).join(' · ')}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export default function IndustryPage() {
  return <Suspense><Industry /></Suspense>;
}
