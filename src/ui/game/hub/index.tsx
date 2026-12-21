'use client';
import { useRouter } from 'next/navigation';
import { create } from 'zustand';
import type { GameState } from '@/engine';
import { sportsOpen, swapOpen } from '@/engine/hub';
import { demoGrade } from '@/engine/demos';
import { Modal, PxIcon, useGameT } from '../kit';

export const HUB_TABS = ['live', 'chat', 'fan', 'memory', 'lore', 'auction', 'swap', 'sports', 'cafe', 'alumni', 'reunion', 'friend', 'museum'] as const;
export type HubTab = (typeof HUB_TABS)[number];
export const useHubTab = create<{ tab: HubTab | null; open: (t: HubTab | null) => void }>((set) => ({ tab: null, open: (tab) => set({ tab }) }));

/** Hal yang menunggu keputusan pemain, per menu. */
export function hubTodo(s: GameState): Partial<Record<HubTab, number>> {
  const h = s.hub ?? {};
  const last = h.fan?.letters.at(-1);
  return {
    chat: (h.chats ?? []).filter((c) => c.reply === undefined).length,
    fan: last && !last.reply ? 1 : 0,
    auction: h.auction && !h.auction.result ? 1 : 0,
    swap: swapOpen(s) ? 1 : 0,
    sports: sportsOpen(s) ? 1 : 0,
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
