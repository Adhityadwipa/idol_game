'use client';
import { CreationRow } from './Creations';
import { useState } from 'react';
import { idolTag } from '@/engine/idol';
import type { GameState } from '@/engine';
import { wishDef, type IdolWish } from '@/engine/wishes';
import { idolLevel, skillRank } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { IdolSprite, Overlay, PxIcon, useGameT } from './kit';
import { RankBadge } from './rank';

/** Kartu satu keinginan: idol + gelembung bicara + efek + biaya + Terima/Tolak. */
export function WishCard({ s, w, onAnswer }: { s: GameState; w: IdolWish; onAnswer?: (accepted: boolean) => void }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const i = s.idols[w.idol_id];
  const d = wishDef(w.wish);
  if (!i || !d) return null;
  const cash = s.agencies[s.player_agency_id]!.money;
  const answer = async (yes: boolean) => {
    if (await dispatch({ type: yes ? 'accept_wish' : 'decline_wish', wish_id: w.id })) onAnswer?.(yes);
  };
  return (
    <div className="flex flex-col gap-2 border-4 border-pink bg-[linear-gradient(#4A2350,#1b1429)] p-2" data-testid="wish-card">
      <div className="flex items-end gap-2">
        <div className="flex shrink-0 flex-col items-center">
          <IdolSprite app={i.appearance} outfit={outfitSprite(i)} anim="wave" scale={3} />
          <b className="text-sm">{idolTag(s, i)}</b>
          <span className="flex items-center gap-1 text-xs text-lilac">Lv {idolLevel(i)} <RankBadge rank={skillRank(i)} small /></span>
        </div>
        {/* gelembung bicara */}
        <div className="relative mb-8 flex-1 border-4 border-night bg-snow p-2 text-[#1b1429]" style={{ animation: 'px-pop .35s both' }}>
          <span className="absolute -left-3 bottom-3 h-0 w-0 border-y-8 border-r-[12px] border-y-transparent border-r-night" aria-hidden />
          <span className="flex items-start gap-1.5"><PxIcon name={d.icon} scale={2} /><b className="text-base leading-tight">“{t(`wish.${d.id}.say`)}”</b></span>
        </div>
      </div>
      <p className="text-sm text-lilac">{t(`wish.${d.id}.d`)}</p>
      <div className="flex flex-wrap gap-1 text-xs">
        {Object.entries(d.stats).map(([k, v]) => <span key={k} className="bg-mint px-1.5 py-0.5 font-bold text-[#1b1429]">{t(`stat.${k}`)} +{v}</span>)}
        {d.mood > 0 && <span className="bg-gold px-1.5 py-0.5 font-bold text-[#1b1429]">{t('wish.mood')} +{d.mood}</span>}
        {d.stress < 0 && <span className="bg-sky px-1.5 py-0.5 font-bold text-[#1b1429]">{t('wish.stress')} {d.stress}</span>}
        {d.stress > 0 && <span className="bg-ruby px-1.5 py-0.5 font-bold text-snow">{t('wish.stress')} +{d.stress}</span>}
        {d.stamina !== 0 && <span className={`px-1.5 py-0.5 font-bold ${d.stamina > 0 ? 'bg-sky text-[#1b1429]' : 'bg-violet text-snow'}`}>{t('wish.stamina')} {d.stamina > 0 ? '+' : ''}{d.stamina}</span>}
        {d.fame > 0 && <span className="bg-pink px-1.5 py-0.5 font-bold text-[#1b1429]">{t('wish.fame')} +{d.fame}</span>}
        {d.special === 'demo' && <span className="bg-gold px-1.5 py-0.5 font-bold text-[#1b1429]">♪ {t('wish.demo')}</span>}
      </div>
      <p className="text-xs text-lilac">{t('wish.decline', { n: -d.decline_mood })}</p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button className="px-btn secondary" onClick={() => answer(false)} data-testid="wish-no">{t('wish.no')}</button>
        <button className="px-btn gold" disabled={cash < d.cost} onClick={() => answer(true)} data-testid="wish-yes"><PxIcon name="check" /> {t('wish.yes')}{d.cost ? ` · ${money(d.cost)}` : ''}</button>
      </div>
    </div>
  );
}

/** Hasil setelah menjawab: idol bersorak (terima) atau sedih (tolak) + skill yang naik. */
export function WishResult({ s, onOk }: { s: GameState; onOk: () => void }) {
  const { t } = useGameT();
  const r = s.last_wish;
  const i = r ? s.idols[r.idol_id] : undefined;
  if (!r || !i) return null;
  const d = wishDef(r.wish);
  const creation = r.creation_id ? (s.creations ?? []).find((x) => x.id === r.creation_id) : undefined;
  const demo = r.demo_id ? (s.demo_library ?? []).find((x) => x.id === r.demo_id) : undefined;
  return (
    <div className="flex flex-col items-center gap-2 text-center" data-testid="wish-result">
      <IdolSprite app={i.appearance} outfit={outfitSprite(i)} anim={r.accepted ? 'celebrate' : 'sad'} scale={4} />
      <b className="text-lg">{t(r.accepted ? 'wish.thanks' : 'wish.sad', { name: idolTag(s, i) })}</b>
      <div className="flex flex-wrap justify-center gap-1">
        {Object.entries(r.gains).map(([k, v], n) => <span key={k} className="bg-mint px-2 py-0.5 font-bold text-[#1b1429]" style={{ animation: `px-pop .4s ${n * 0.15}s both` }}>{t(`stat.${k}`)} +{v}</span>)}
        {r.accepted && d && ([['mood', d.mood], ['stress', d.stress], ['fame', d.fame], ['buzz', d.buzz]] as const).filter(([, v]) => v).map(([k, v]) => (
          <span key={k} className={`px-2 py-0.5 font-bold text-[#1b1429] ${(k === 'stress' ? v < 0 : v > 0) ? 'bg-sky' : 'bg-pink'}`}>{t(`wish.fx.${k}`)} {v > 0 ? '+' : ''}{v}</span>
        ))}
      </div>
      {demo && (
        <div className="w-full bg-night/70 p-2 text-left" data-testid="wish-demo">
          <b className="text-gold">🎵 {t('wish.demoMade', { name: idolTag(s, i) })}</b>
          <div className="text-sm">{demo.genre} · {t('wish.demoQ', { q: demo.quality, hook: demo.hook })}</div>
        </div>
      )}
      {creation && (
        <div className="w-full" style={{ animation: 'px-pop .4s .3s both' }} data-testid="wish-creation">
          <b className="text-gold">{t('cr.made', { name: idolTag(s, i) })}</b>
          <CreationRow s={s} c={creation} />
        </div>
      )}
      <button className="px-btn" onClick={onOk} data-testid="wish-ok">OK</button>
    </div>
  );
}

/** Pop-up keinginan idol yang baru masuk minggu ini (satu per satu). */
export function IdolWishModal({ s, onDone }: { s: GameState; onDone: () => void }) {
  const { t } = useGameT();
  const [done, setDone] = useState<string[]>([]);
  const [showResult, setShowResult] = useState(false);
  const list = (s.idol_wishes ?? []).filter((w) => w.created === s.week - 1 && !done.includes(w.id));
  if (showResult) {
    return (
      <Overlay label={t('wish.title')}>
        <div className="px-panel max-h-[90dvh] w-full max-w-sm overflow-y-auto p-4"><WishResult s={s} onOk={() => { setShowResult(false); if (!list.length) onDone(); }} /></div>
      </Overlay>
    );
  }
  const w = list[0];
  if (!w) return null;
  return (
    <Overlay label={t('wish.title')} testid="wish-modal">
      <div className="px-panel flex max-h-[90dvh] w-full max-w-md flex-col gap-2 overflow-y-auto p-3" style={{ animation: 'px-pop .35s both' }}>
        <div className="flex items-center gap-2">
          <PxIcon name="heart" scale={2} />
          <h2 className="flex-1 text-xl font-bold text-gold">{t('wish.title')}</h2>
          {list.length > 1 && <span className="text-sm text-lilac">{t('wish.more', { n: list.length - 1 })}</span>}
        </div>
        <WishCard s={s} w={w} onAnswer={() => { setDone([...done, w.id]); setShowResult(true); }} />
        <button className="px-btn secondary self-start" onClick={onDone} data-testid="wish-later">{t('wish.later')}</button>
      </div>
    </Overlay>
  );
}
