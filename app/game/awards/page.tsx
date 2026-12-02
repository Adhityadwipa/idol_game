'use client';
import { useArtist } from '@/ui/game/credit';
import { useState } from 'react';
import { calendar, type AwardResult } from '@/engine';
import { members } from '@/engine/group';
import { CEREMONIES, DAESANG, type CeremonyKind } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, Portrait, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

const KIND_ICON: Record<CeremonyKind, string> = { music: 'music', disc: 'disc', film: 'film', variety: 'tv', fan: 'heart', producer: 'music', performance: 'fans', drama: 'film', global: 'plane', creator: 'camera' };
const KIND_TONE: Record<CeremonyKind, string> = { music: 'border-pink', disc: 'border-gold', film: 'border-sky', variety: 'border-mint', fan: 'border-tangerine', producer: 'border-gold', performance: 'border-pink', drama: 'border-sky', global: 'border-mint', creator: 'border-tangerine' };

/** Ajang penghargaan: musik, disc, film & drama, variety, pilihan fans. */
export default function AwardsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const artist = useArtist(s);
  const { weekOfYear, year } = calendar(s.week);
  const years = [...new Set(s.awards.map((a) => a.year))].sort((a, b) => b - a);
  const [y, setY] = useState(years[0] ?? year);
  const held = CEREMONIES.filter((c) => s.awards.some((a) => a.year === y && a.ceremony === c.id));
  const [cid, setCid] = useState<string>(held[held.length - 1]?.id ?? CEREMONIES[0].id);
  const cer = CEREMONIES.find((c) => c.id === cid)!;
  const list = s.awards.filter((a) => a.year === y && a.ceremony === cid).sort((a, b) => Number(DAESANG.includes(b.category)) - Number(DAESANG.includes(a.category)));
  const mineCount = s.awards.filter((a) => isMine(a)).length;

  function isMine(a: AwardResult) {
    const ag = a.winner_idol ? s.idols[a.winner_idol]?.agency_id : s.groups[a.winner_group]?.agency_id;
    return ag === s.player_agency_id;
  }
  function winnerName(a: AwardResult) {
    if (a.winner_idol) {
      const i = s.idols[a.winner_idol];
      const g = s.groups[a.winner_group];
      return `${i?.stage_name ?? '?'}${g ? ` (${g.name})` : ''}`;
    }
    const g = s.groups[a.winner_group];
    const r = a.winner_release ? s.releases[a.winner_release] : undefined;
    return `${r ? artist(r) : g?.name ?? '?'}${r ? ` · “${r.title}”` : ''}`;
  }
  // panggung: pemenang hadiah utama (atau pertama) di atas panggung
  const star = list[0];
  const stageMembers = star ? (star.winner_idol ? [s.idols[star.winner_idol]].filter(Boolean) : s.groups[star.winner_group] ? members(s, s.groups[star.winner_group]!) : []) : [];
  const nextCer = CEREMONIES.find((c) => c.week > weekOfYear);

  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="trophy" right={<Tag tone="gold">🏆 {mineCount}</Tag>}>{t('aw.title')}</PageTitle>
      {nextCer && <p className="text-sm text-lilac">{t('aw.next', { name: t(`ceremony.${nextCer.id}`), w: nextCer.week - weekOfYear })}</p>}

      <div className="grid grid-cols-4 gap-1 sm:grid-cols-7" role="tablist">
        {CEREMONIES.map((c) => {
          const done = s.awards.some((a) => a.year === y && a.ceremony === c.id);
          return (
            <button key={c.id} role="tab" aria-selected={cid === c.id} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 border-2 p-1 ${cid === c.id ? `${KIND_TONE[c.kind]} bg-violet` : 'border-violet bg-night'} ${done ? '' : 'opacity-60'}`} onClick={() => setCid(c.id)}>
              <PxIcon name={KIND_ICON[c.kind]} scale={2} />
              <span className="text-center text-xs leading-tight">{t(`ceremony.${c.id}`)}</span>
              <span className="text-xs text-lilac">{t('aw.week', { w: c.week })}</span>
            </button>
          );
        })}
      </div>
      {years.length > 1 && (
        <div className="flex gap-1">{years.map((yy) => <button key={yy} className={`px-btn ${yy === y ? '' : 'secondary'}`} onClick={() => setY(yy)}>{t('aw.year', { y: yy })}</button>)}</div>
      )}

      <div className="relative">
        <PerformanceView
          key={`${cid}|${y}|${star?.winner_group}|${star?.winner_idol}`}
          options={{ backdrop: 'award', anim: 'celebrate', members: stageMembers.map((i) => ({ id: i!.id, app: i!.appearance, outfit: outfitSprite(i!) })), crowd: 0.8, confetti: !!star, accent: '#FFC857' }}
          className="aspect-video max-h-[34dvh] w-full"
        />
        <div className="absolute top-2 left-2 bg-night/85 px-2 py-1">
          <div className="font-bold text-gold">{t(`ceremony.${cid}`)} {y}</div>
          <div className="text-sm text-lilac">{t(`aw.kind.${cer.kind}`)}</div>
        </div>
      </div>

      {list.length ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {list.map((a, k) => {
            const me = isMine(a);
            const big = DAESANG.includes(a.category);
            const i = a.winner_idol ? s.idols[a.winner_idol] : undefined;
            const lead = i ?? (s.groups[a.winner_group] ? members(s, s.groups[a.winner_group]!)[0] : undefined);
            return (
              <Card key={k} className={`${big ? 'border-gold' : ''} ${me ? 'bg-violet' : ''}`}>
                <div className="flex items-center gap-2">
                  {lead ? <Portrait app={lead.appearance} outfit={outfitSprite(lead)} scale={2} /> : <PxIcon name="trophy" scale={3} />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <PxIcon name={big ? 'crown' : 'trophy'} />
                      <span className={`font-bold ${big ? 'text-gold' : 'text-pink'}`}>{t(`award.${a.category}`)}</span>
                    </div>
                    <div className="truncate">{winnerName(a)}</div>
                    {me && <Tag tone="gold">{t('aw.mine')}</Tag>}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : <p className="text-lilac">{t('aw.notYet')}</p>}
    </div>
  );
}
