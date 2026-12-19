'use client';
import { useState } from 'react';
import { calendar, type GameState, type Idol } from '@/engine';
import type { Creation } from '@/engine/creations';
import { idolTag } from '@/engine/idol';
import { useGame } from '@/game/store';
import { IdolSprite, Modal, Tag, useGameT } from './kit';
import { RankBadge } from './rank';
import { outfitSprite } from '@/engine/style';

const ICON = { song: '🎵', lyrics: '✍️', choreo: '💃' } as const;

/** Satu karya: ikon, judul, kategori, peringkat, status terjual. */
export function CreationRow({ s, c, by }: { s: GameState; c: Creation; by?: boolean }) {
  const { t, money } = useGameT();
  const i = s.idols[c.idol_id];
  const cal = calendar(Math.max(1, c.week));
  const rel = c.release_id ? s.releases[c.release_id] : undefined;
  const peak = rel ? Math.min(999, ...Object.values(rel.peak)) : 999;
  return (
    <div className="flex items-center gap-2 bg-night/60 p-2" data-testid="creation">
      <span className="text-2xl" aria-hidden>{ICON[c.kind]}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold">“{c.title}”</div>
        <div className="text-sm text-lilac">{t(`cr.kind.${c.kind}`)}{by && i ? ` · ${idolTag(s, i)}` : ''} · {cal.year}/{cal.month}</div>
        {c.sold && <div className="text-sm text-mint">{t('cr.soldTo', { group: s.groups[c.sold.group_id]?.name ?? '-', price: money(c.sold.price) })}</div>}
        {rel && <div className="text-sm text-gold">📈 {t('cr.released', { title: rel.title, peak: peak < 999 ? peak : '-' })}</div>}
      </div>
      <RankBadge rank={c.grade} title={t('cr.grade')} />
    </div>
  );
}

/** Pop-up tawaran beli karya + negosiasi harga. */
export function CreationOfferModal({ s }: { s: GameState }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const o = s.creation_offer;
  const nego = s.creation_nego;
  const c = o ? (s.creations ?? []).find((x) => x.id === o.creation_id) : undefined;
  const [ask, setAsk] = useState(0);
  if (nego && nego !== 'countered') {
    return (
      <Modal title={t('cr.offerTitle')} actions={<button className="px-btn gold" onClick={() => dispatch({ type: 'dismiss_creation_nego' })}>OK</button>}>
        <p className="text-center text-lg font-bold">{t(`cr.nego.${nego}`)}</p>
      </Modal>
    );
  }
  if (!o || !c) return null;
  const g = s.groups[o.group_id];
  const i = s.idols[c.idol_id] as Idol | undefined;
  const cur = ask || Math.round((o.price * 1.2) / 100_000) * 100_000;
  return (
    <Modal title={t('cr.offerTitle')}>
      <div className="flex flex-col gap-2" data-testid="creation-offer">
        <div className="flex items-center gap-2">
          {i && <IdolSprite app={i.appearance} outfit={outfitSprite(i)} scale={3} />}
          <p className="flex-1">{t(o.countered ? 'cr.counterMsg' : 'cr.offerMsg', { group: g?.name ?? '-', title: c.title })}</p>
        </div>
        <CreationRow s={s} c={c} by />
        <div className="text-center text-xl font-bold text-gold">{t('cr.offerPrice')}: {money(o.price)}</div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-sm">{t('cr.ask')}:</span>
          {[1.1, 1.25, 1.5].map((k) => {
            const v = Math.round((o.price * k) / 100_000) * 100_000;
            return <button key={k} className={`px-btn ${cur === v ? 'gold' : 'secondary'}`} onClick={() => setAsk(v)}>{money(v)}</button>;
          })}
        </div>
        <p className="text-sm text-lilac">{t('cr.negoHint')}</p>
        <div className="grid grid-cols-3 gap-1">
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'creation_offer', choice: 'decline' })}>{t('cr.decline')}</button>
          <button className="px-btn" onClick={() => { setAsk(0); dispatch({ type: 'creation_offer', choice: 'counter', ask: cur }); }} data-testid="cr-counter">{t('cr.counter')}</button>
          <button className="px-btn gold" onClick={() => dispatch({ type: 'creation_offer', choice: 'accept' })} data-testid="cr-sell">{t('cr.sell')}</button>
        </div>
      </div>
    </Modal>
  );
}
