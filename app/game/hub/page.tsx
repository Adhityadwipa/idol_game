'use client';
import { useGame } from '@/game/store';
import { PageTitle, PxIcon, useGameT } from '@/ui/game/kit';
import { ChatTab, FanTab, LiveTab } from '@/ui/game/hub/Fans';
import { AuctionTab, LoreTab, ReunionTab, SportsTab, SwapTab } from '@/ui/game/hub/Stage';
import { AlumniTab, CafeTab, FriendTab, MemoryTab, MuseumTab } from '@/ui/game/hub/World';
import { CardsTab, ContestTab, CoverTab, MusicalTab, PosterTab, SeasonTab, SleeperTab, SongTab } from '@/ui/game/hub/Create';
import { BoxTab, DuelTab, EraTab, HouseTab, NickTab, PopupTab, SetlistTab } from '@/ui/game/hub/Brand';
import { BetTab, FanCallTab, LookTab, ParcelTab, SnackTab, WallTab } from '@/ui/game/hub/Life';
import { CapsuleTab, DinerTab, GhostTab, KidsTab, RadioTab, TownTab, WhatifTab } from '@/ui/game/hub/Town';
import { HUB_SECTIONS, hubTodo, useHubTab, type HubTab } from '@/ui/game/hub';
import type { HubProps } from '@/ui/game/hub/art';

const VIEW: Record<HubTab, { icon: string; color: string; C: (p: HubProps) => React.ReactNode }> = {
  live: { icon: 'camera', color: '#E0475B', C: LiveTab },
  chat: { icon: 'sns', color: '#3F6FC4', C: ChatTab },
  fan: { icon: 'heart', color: '#C2447A', C: FanTab },
  memory: { icon: 'star', color: '#B9852A', C: MemoryTab },
  lore: { icon: 'film', color: '#4B3A9B', C: LoreTab },
  auction: { icon: 'disc', color: '#8A5A1F', C: AuctionTab },
  swap: { icon: 'mic', color: '#C46A2F', C: SwapTab },
  sports: { icon: 'trophy', color: '#2F8F7A', C: SportsTab },
  cafe: { icon: 'gift', color: '#A8633C', C: CafeTab },
  alumni: { icon: 'user', color: '#4F6F8F', C: AlumniTab },
  reunion: { icon: 'concert', color: '#8A3B8F', C: ReunionTab },
  friend: { icon: 'collab', color: '#2F7FA0', C: FriendTab },
  museum: { icon: 'crown', color: '#7A5F14', C: MuseumTab },
  song: { icon: 'music', color: '#7A3FA8', C: SongTab },
  poster: { icon: 'camera', color: '#C2447A', C: PosterTab },
  musical: { icon: 'ticket', color: '#8A3B4F', C: MusicalTab },
  cover: { icon: 'vote', color: '#3F6FC4', C: CoverTab },
  sleeper: { icon: 'lock', color: '#3A4B8F', C: SleeperTab },
  contest: { icon: 'outfit', color: '#A8633C', C: ContestTab },
  season: { icon: 'calendar', color: '#2F8F7A', C: SeasonTab },
  cards: { icon: 'album', color: '#B9852A', C: CardsTab },
  whatif: { icon: 'info', color: '#5B3FA0', C: WhatifTab },
  capsule: { icon: 'clock', color: '#4F6F8F', C: CapsuleTab },
  radio: { icon: 'radio', color: '#4B3A9B', C: RadioTab },
  town: { icon: 'building', color: '#2F7FA0', C: TownTab },
  ghost: { icon: 'mood', color: '#46406B', C: GhostTab },
  diner: { icon: 'money', color: '#8A5A1F', C: DinerTab },
  setlist: { icon: 'concert', color: '#7A3FA8', C: SetlistTab },
  box: { icon: 'gift', color: '#A8633C', C: BoxTab },
  era: { icon: 'crown', color: '#C2447A', C: EraTab },
  nick: { icon: 'sns', color: '#3F6FC4', C: NickTab },
  duel: { icon: 'mic', color: '#B23A48', C: DuelTab },
  popup: { icon: 'money', color: '#2F8F7A', C: PopupTab },
  house: { icon: 'home', color: '#8A5A1F', C: HouseTab },
  fancall: { icon: 'camera', color: '#C2447A', C: FanCallTab },
  wall: { icon: 'heart', color: '#B9852A', C: WallTab },
  look: { icon: 'user', color: '#7A3FA8', C: LookTab },
  snack: { icon: 'gift', color: '#C46A2F', C: SnackTab },
  parcel: { icon: 'home', color: '#A8633C', C: ParcelTab },
  bet: { icon: 'vote', color: '#2F8F7A', C: BetTab },
  kids: { icon: 'star', color: '#C46A2F', C: KidsTab },
};

export default function HubPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const { tab, open } = useHubTab();
  const todo = hubTodo(s);
  if (tab) {
    const { C, icon } = VIEW[tab];
    return (
      <div className="flex flex-col gap-3">
        <PageTitle icon={icon} right={<button className="px-btn secondary" onClick={() => open(null)} data-testid="hub-back">◀ {t('hub.back')}</button>}>{t(`hub.t.${tab}`)}</PageTitle>
        <C s={s} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="star">{t('nav.hub')}</PageTitle>
      <div className="flex flex-col gap-3" data-testid="hub-tiles">
      {HUB_SECTIONS.map((sec) => <section key={sec.id} className="flex flex-col gap-1">
      <h2 className="text-lg font-bold text-gold">{t(`hub.s.${sec.id}`)}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {sec.tabs.map((id) => (
          <button key={id} onClick={() => open(id)} data-testid={`hub-${id}`} className="relative flex min-h-28 flex-col gap-1 border-4 border-[#1b1429] p-2 text-left text-snow shadow-[inset_0_-6px_0_0_rgba(0,0,0,0.25)]" style={{ background: VIEW[id].color }}>
            <PxIcon name={VIEW[id].icon} scale={3} />
            <b className="leading-tight">{t(`hub.t.${id}`)}</b>
            <span className="text-base leading-tight">{t(`hub.d.${id}`)}</span>
            {!!todo[id] && <span className="absolute top-1 right-1 bg-gold px-2 font-bold text-night">{todo[id]}</span>}
          </button>
        ))}
      </div>
      </section>)}
      </div>
    </div>
  );
}
