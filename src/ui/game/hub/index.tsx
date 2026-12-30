'use client';
import { useRouter } from 'next/navigation';
import { create } from 'zustand';
import type { GameState, Group } from '@/engine';
import { sportsOpen, swapOpen } from '@/engine/hub';
import { concertSongs, pendingConcerts } from '@/engine/brand';
import { openBet, openCall, openLook, openParcel } from '@/engine/life';
import { pendingCall } from '@/engine/town';
import { demoGrade } from '@/engine/demos';
import { Modal, PxIcon, useGameT } from '../kit';

export const HUB_TABS = ['live', 'chat', 'fan', 'memory', 'lore', 'auction', 'swap', 'sports', 'cafe', 'alumni', 'reunion', 'friend', 'museum',
  'song', 'poster', 'musical', 'cover', 'sleeper', 'contest', 'season', 'cards', 'whatif', 'capsule', 'radio', 'town', 'ghost', 'diner', 'kids', 'setlist', 'box', 'era', 'nick', 'duel', 'popup', 'house',
  'fancall', 'wall', 'look', 'parcel', 'bet', 'snack'] as const;
export type HubTab = (typeof HUB_TABS)[number];
export const useHubTab = create<{ tab: HubTab | null; open: (t: HubTab | null) => void }>((set) => ({ tab: null, open: (tab) => set({ tab }) }));

/** Menu dikelompokkan supaya mudah dicari. */
export const HUB_SECTIONS: { id: string; tabs: HubTab[] }[] = [
  { id: 'music', tabs: ['era', 'box', 'setlist', 'song', 'poster', 'cover', 'sleeper', 'season', 'auction', 'lore'] },
  { id: 'fans', tabs: ['fancall', 'wall', 'look', 'snack', 'nick', 'popup', 'cards', 'radio', 'contest', 'live', 'fan'] },
  { id: 'team', tabs: ['parcel', 'bet', 'duel', 'musical', 'capsule', 'chat', 'swap', 'sports', 'kids', 'alumni', 'reunion'] },
  { id: 'world', tabs: ['house', 'town', 'ghost', 'diner', 'whatif', 'cafe', 'friend', 'memory', 'museum'] },
];

/** Hal yang menunggu keputusan pemain, per menu. */
export function hubTodo(s: GameState): Partial<Record<HubTab, number>> {
  const h = s.hub ?? {};
  const last = h.fan?.letters.at(-1);
  return {
    setlist: pendingConcerts(s).filter((c) => !c.setlist && c.week - s.week <= 1 && concertSongs(s, c).length > 1).length,
    nick: h.nick ? 1 : 0,
    duel: h.duel && h.duel.win === undefined ? 1 : 0,
    fancall: openCall(s) ? 1 : 0,
    look: openLook(s) ? 1 : 0,
    parcel: openParcel(s) ? 1 : 0,
    bet: openBet(s) ? 1 : 0,
    house: h.house && !h.house.result ? 1 : 0,
    chat: (h.chats ?? []).filter((c) => c.reply === undefined).length,
    fan: last && !last.reply ? 1 : 0,
    auction: h.auction && !h.auction.result ? 1 : 0,
    swap: swapOpen(s) ? 1 : 0,
    sports: sportsOpen(s) ? 1 : 0,
    sleeper: h.sleeper && !h.sleeper.guess ? 1 : 0,
    radio: pendingCall(s) ? 1 : 0,
    contest: h.contest && h.contest.pick === undefined ? 1 : 0,
    capsule: (h.capsules ?? []).filter((c) => !c.opened && s.week >= c.open).length,
    lore: Object.entries(h.lore ?? {}).filter(([id, l]) => l.theory === 'wait' && s.groups[id]?.status === 'active').length,
  };
}
export const hubBadge = (s: GameState): number => Object.values(hubTodo(s)).reduce((a, b) => a + b, 0);

/** Undangan lelang: hanya muncul sekali saat lelang dibuka. */
export function AuctionInvite({ s, onDone }: { s: GameState; onDone: () => void }) {
  const { t, money } = useGameT();
  const router = useRouter();
  const a = s.hub!.auction!;
  return (
    <Modal title={t('hub.t.auction')} onClose={onDone} actions={<><button className="px-btn secondary" onClick={onDone} data-testid="auction-later">{t('art.later')}</button><button className="px-btn" onClick={() => { useHubTab.getState().open('auction'); onDone(); router.push('/game/hub'); }} data-testid="auction-open">{t('auc.enter')}</button></>}>
      <div className="flex items-center gap-3"><PxIcon name="disc" scale={4} /><p>{t('auc.invite', { composer: a.demo.composer, g: demoGrade(a.demo), m: money(a.price), n: a.until - s.week })}</p></div>
    </Modal>
  );
}

/** Pintasan dari layar produksi ke identitas era & kotak album. */
export function BrandLinks({ g }: { g: Group }) {
  const { t } = useGameT();
  const router = useRouter();
  const go = (tab: HubTab) => { useHubTab.getState().open(tab); router.push('/game/hub'); };
  return (
    <div className="grid grid-cols-2 gap-2">
      {([['era', 'camera', !!g.era], ['box', 'gift', !!g.box]] as const).map(([id, icon, ok]) => <button key={id} className={`px-btn ${ok ? 'secondary' : 'gold'}`} onClick={() => go(id)} data-testid={`link-${id}`}><PxIcon name={ok ? 'check' : icon} /> {t(`hub.t.${id}`)}</button>)}
    </div>
  );
}
