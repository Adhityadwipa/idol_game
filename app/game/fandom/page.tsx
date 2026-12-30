'use client';
import { studioCrowd } from '@/engine/fans';
import { useEffect, useRef } from 'react';
import { MARKETS, type FeedPost } from '@/engine';
import { members } from '@/engine/group';
import { useGame } from '@/game/store';
import { composeFanAvatar } from '@/sprites/assets';
import { hasUnlock } from '@/engine/levels';
import { Card, PageTitle, Portrait, Tag, useGameT, PxIcon } from '@/ui/game/kit';
import { outfitSprite } from '@/engine/style';
import { PerformanceView } from '@/ui/game/PerformanceView';
import { FanLifeBlock } from '@/ui/game/FanLife';

function FanAvatar({ seed }: { seed: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const b = composeFanAvatar(seed);
    ref.current?.getContext('2d')?.putImageData(new ImageData(b.toBytes() as Uint8ClampedArray<ArrayBuffer>, 16, 16), 0, 0);
  }, [seed]);
  return <canvas ref={ref} width={16} height={16} className="pixelated shrink-0" style={{ width: 32, height: 32 }} aria-hidden />;
}

function Post({ p }: { p: FeedPost }) {
  const { t, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const idol = p.idol_id ? s.idols[p.idol_id] : undefined;
  const vars: Record<string, string | number> = { ...p.vars };
  if (typeof vars.nick === 'string') vars.nick = t(`nick.${vars.nick}`);
  if (typeof vars.show === 'string') vars.show = t(`show.${vars.show}`);
  if (typeof vars.ceremony === 'string') vars.ceremony = t(`ceremony.${vars.ceremony}`);
  if (typeof vars.ev === 'string') vars.ev = t(`cev.${vars.ev}`);
  return (
    <li className={`flex gap-2 p-2 ${p.kind === 'official' ? 'bg-violet' : p.kind === 'news' ? 'bg-plum' : 'bg-night/60'}`}>
      {p.kind === 'official' && idol ? <Portrait app={idol.appearance} outfit={outfitSprite(idol)} scale={1} /> : <FanAvatar seed={p.seed} />}
      <div className="min-w-0 flex-1">
        <div className="text-sm text-lilac">{t(`feed.kind.${p.kind}`)} · ❤ {num(p.likes)}</div>
        <div>{t(p.key, vars)}</div>
      </div>
    </li>
  );
}

export default function FandomPage() {
  const { t, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const groups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status !== 'disbanded');
  const feed = hasUnlock(s, 'sns') ? s.feed : s.feed.filter((p) => p.kind === 'news');
  const fansign = groups.find((g) => (s.group_promo[g.id] ?? []).includes('fansign'));
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="sns">{t('nav.fandom')}</PageTitle>
      {fansign && (
        <PerformanceView options={{ backdrop: 'fansign', anim: 'wave', members: members(s, fansign).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m) })), crowd: studioCrowd(fansign) }} className="aspect-[3/1] max-h-[30dvh] w-full" />
      )}
      <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-3">
          {groups.map((g) => {
            const tot = g.fans.general * 0.05 + g.fans.casual + g.fans.core || 1;
            return (
              <Card key={g.id}>
                <h2 className="mb-2 text-xl font-bold text-gold">{g.name} · {g.fandom_name}</h2>
                {(['general', 'casual', 'core'] as const).map((k) => (
                  <div key={k} className="grid grid-cols-[7rem_1fr_5rem] items-center gap-2 text-sm">
                    <span>{t(`fan.${k}`)}</span>
                    <div className="h-3 bg-night"><div className="h-full bg-pink" style={{ width: `${Math.min(100, ((k === 'general' ? g.fans.general * 0.05 : g.fans[k]) / tot) * 100)}%` }} /></div>
                    <span className="text-right">{num(g.fans[k])}</span>
                  </div>
                ))}
                <div className="mt-2 grid grid-cols-3 gap-1 text-sm">
                  {([['heart', t('fan.loyalty'), g.fans.loyalty, '#FF3E7F'], ['mood', t('fan.mood'), g.fans.mood, '#FFC857'], ['sns', 'Buzz', g.buzz, '#4FA3FF']] as const).map(([ic, label, v, col]) => (
                    <div key={label} className="flex flex-col items-center border-2 border-violet bg-night/60 p-1">
                      <PxIcon name={ic} scale={2} />
                      <span className="text-xs text-lilac">{label}</span>
                      <span className="h-1.5 w-full bg-night" aria-hidden><span className="block h-full" style={{ width: `${Math.min(100, v)}%`, background: col }} /></span>
                      <span className="font-bold tabular-nums">{Math.round(v)}</span>
                    </div>
                  ))}
                </div>
                <h3 className="mt-2 flex items-center gap-1 font-bold"><PxIcon name="user" /> {t('fan.byMember')}</h3>
                {(() => {
                  const ms = members(s, g);
                  const max = Math.max(1, ...ms.map((m) => g.fans.by_member[m.id] ?? 0));
                  return (
                    <ul className="flex flex-col gap-1 text-sm">
                      {[...ms].sort((a, b) => (g.fans.by_member[b.id] ?? 0) - (g.fans.by_member[a.id] ?? 0)).map((m, k) => (
                        <li key={m.id} className="grid grid-cols-[auto_5.5rem_1fr_4rem] items-center gap-2">
                          <Portrait app={m.appearance} outfit={outfitSprite(m)} scale={1} />
                          <span className="truncate font-bold">{k === 0 ? '👑 ' : ''}{m.stage_name}</span>
                          <span className="h-2.5 bg-night" aria-hidden><span className="block h-full bg-pink" style={{ width: `${((g.fans.by_member[m.id] ?? 0) / max) * 100}%` }} /></span>
                          <span className="text-right tabular-nums">{num(g.fans.by_member[m.id] ?? 0)}</span>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
                <h3 className="mt-2 flex items-center gap-1 font-bold"><PxIcon name="plane" /> {t('fan.byCountry')}</h3>
                {(() => {
                  const max = Math.max(1, ...MARKETS.map((m) => g.fans.by_country[m] ?? 0));
                  return (
                    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                      {[...MARKETS].sort((a, b) => (g.fans.by_country[b] ?? 0) - (g.fans.by_country[a] ?? 0)).map((m) => (
                        <li key={m} className="grid grid-cols-[2.2rem_1fr_3.6rem] items-center gap-1">
                          <span className="bg-violet px-1 text-center text-xs font-bold">{m}</span>
                          <span className="h-2 bg-night" aria-hidden><span className="block h-full bg-sky" style={{ width: `${((g.fans.by_country[m] ?? 0) / max) * 100}%` }} /></span>
                          <span className="text-right tabular-nums">{num(g.fans.by_country[m] ?? 0)}</span>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
                <FanLifeBlock g={g} />
              </Card>
            );
          })}
        </div>
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('fan.feed')}</h2>
          <ul className="flex max-h-[70dvh] flex-col gap-1 overflow-y-auto">{feed.slice(0, 60).map((p) => <Post key={p.id} p={p} />)}</ul>
        </Card>
      </div>
    </div>
  );
}
