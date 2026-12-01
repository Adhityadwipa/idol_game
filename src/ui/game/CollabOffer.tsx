'use client';
import { Credit } from './Credit';
import { idolTag } from '@/engine/idol';
import type { CollabOffer, GameState } from '@/engine';
import { collabCost, collabInfo, defaultProd, sideName } from '@/engine/collab';
import { useGame } from '@/game/store';
import { Logo } from './assets';
import { Modal, Portrait, PxIcon, useGameT } from './kit';
import { outfitSprite } from '@/engine/style';

function Face({ s, gid, iid }: { s: GameState; gid: string; iid?: string }) {
  const i = iid ? s.idols[iid] : undefined;
  const g = s.groups[gid];
  if (i) return <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={2} />;
  return g ? <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={2} /> : null;
}

/** Satu kartu tawaran kolab NPC (dipakai di pop-up & menu Kolaborasi). */
export function CollabOfferCard({ s, o }: { s: GameState; o: CollabOffer }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const theirs = s.groups[o.their_group];
  if (!theirs) return null;
  const info = collabInfo(o.type);
  const cost = collabCost(o.type, o.profit_split * 0.6, info.song ? defaultProd(theirs) : undefined);
  const withGroup = (gid: string, iid?: string) => (iid && s.idols[iid] ? `${idolTag(s, s.idols[iid]!)} (${s.groups[gid]?.name ?? ''})` : sideName(s, { group_id: gid }));
  const them = withGroup(o.their_group, o.their_idol);
  const us = withGroup(o.my_group, o.my_idol);
  return (
    <div className="flex flex-col gap-2 border-4 border-sky bg-[linear-gradient(#1F3560,#1b1429)] p-2" data-testid="collab-offer">
      <div className="flex items-center justify-center gap-3">
        <Face s={s} gid={o.my_group} iid={o.my_idol} />
        <b className="text-2xl text-gold">×</b>
        <Face s={s} gid={o.their_group} iid={o.their_idol} />
      </div>
      <div className="grid gap-1 sm:grid-cols-2">
        <Credit s={s} idolId={o.their_idol} groupId={o.their_group} label={t('credit.from')} compact />
        <Credit s={s} idolId={o.my_idol} groupId={o.my_group} label={t('credit.for')} compact />
      </div>
      <p className="text-center"><PxIcon name={info.icon} /> {t('coff.body', { them, us, type: t(`collab.${o.type}`) })}</p>
      <p className="text-center text-sm text-lilac">{t(`collab.d.${o.type}`)}</p>
      <p className="text-center text-sm">{t('coff.share', { p: Math.round(o.profit_split * 100), cost: money(cost), weeks: info.weeks })}</p>
      <div className="flex justify-center gap-2">
        <button className="px-btn secondary" onClick={() => dispatch({ type: 'decline_collab_offer', offer_id: o.id })} data-testid="coff-decline">{t('coff.decline')}</button>
        <button className="px-btn gold" onClick={() => dispatch({ type: 'accept_collab_offer', offer_id: o.id })} data-testid="coff-accept"><PxIcon name="check" /> {t('coff.accept')}</button>
      </div>
    </div>
  );
}

/** Pop-up tawaran kolab baru minggu ini. */
export function CollabOfferModal({ s, onDone }: { s: GameState; onDone: () => void }) {
  const { t } = useGameT();
  const list = (s.collab_offers ?? []).filter((o) => o.expires === s.week + 2);
  if (!list.length) return null;
  return (
    <Modal title={t('coff.title')} onClose={onDone} actions={<button className="px-btn secondary" onClick={onDone} data-testid="coff-later">{t('coff.later')}</button>}>
      <div className="flex flex-col gap-2">{list.map((o) => <CollabOfferCard key={o.id} s={s} o={o} />)}</div>
    </Modal>
  );
}
