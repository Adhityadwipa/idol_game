'use client';
import { ShowBadge } from './SurvivalCut';
import { WorkLog } from './WorkResults';
import { CreationRow } from './Creations';
import { idolWorks } from '@/engine/works';
import { useState } from 'react';
import { idolTag } from '@/engine/idol';
import { ACTIVITY_GROUPS, ACTIVITY_ICON } from './iconMap';
import { RANK_STYLE, RankBadge, RankLegend, StatRow } from './rank';
import { STAT_KEYS, type FacilityId, type GameState, type Idol } from '@/engine';
import { fameRank, skillRank, groupFans } from '@/engine/idol';
import { facilityCost } from '@/engine/finance';
import { outfitSprite } from '@/engine/style';
import { activityTarget, type RoomId } from '@/scenes/building';
import { useGame } from '@/game/store';
import { Bar, IdolSprite, Modal, Portrait, PxIcon, Tag, useGameT } from './kit';
import { roomBonusPct, SESSION_ROOMS, SESSION_STAMINA, SESSION_STATS, sessionRoomOpen, sessionsLeft, type SessionRoom } from '@/engine/training';
import { balance } from '@/engine/core';
import { contractTerms } from '@/engine/agency';
import { shopUnits, MERCH_PRICE } from '@/engine/shop';
import { useSessions } from './sessions';
import { bondLabel, bondsOf } from '@/engine/romance';
import { brandById } from '@/engine/brands';
import { positionFit, UNIQUE_POSITIONS } from '@/engine/group';
import { rankOf } from '@/engine/idol';
import { POSITIONS, type Position } from '@/engine';

const POS_ICON: Record<Position, string> = {
  leader: 'crown', main_vocal: 'mic', lead_vocal: 'mic', sub_vocal: 'music', main_dancer: 'dance-shoe', lead_dancer: 'dance-shoe',
  main_rapper: 'music', lead_rapper: 'music', sub_rapper: 'music', visual: 'camera', center: 'star', face: 'heart', maknae: 'user',
};

/** Atur posisi idol di grupnya: chip berikon dengan rank kecocokan; posisi unik otomatis pindah dari anggota lain. */
export function PositionEditor({ s, idol }: { s: GameState; idol: Idol }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const g = idol.group_ids.map((id) => s.groups[id]).find((x) => x && x.agency_id === s.player_agency_id && x.status !== 'disbanded');
  if (!g) return null;
  const mine = g.positions[idol.id] ?? [];
  const holderOf = (p: Position) => g.member_ids.find((id) => id !== idol.id && (g.positions[id] ?? []).includes(p));
  const toggle = (p: Position) => {
    const next: Record<string, Position[]> = Object.fromEntries(g.member_ids.map((id) => [id, [...(g.positions[id] ?? [])]]));
    if (mine.includes(p)) next[idol.id] = next[idol.id]!.filter((x) => x !== p);
    else {
      if (UNIQUE_POSITIONS.includes(p)) for (const id of g.member_ids) next[id] = next[id]!.filter((x) => x !== p);
      next[idol.id] = [...next[idol.id]!, p];
    }
    void dispatch({ type: 'set_positions', group_id: g.id, positions: next });
  };
  return (
    <div>
      <h3 className="mb-1 flex items-center gap-1 font-bold text-gold"><PxIcon name="star" /> {t('posed.title', { group: g.name })}</h3>
      <div className="mb-1 flex flex-wrap gap-1">
        {mine.length ? mine.map((p) => <Tag key={p} tone="mint">{t(`pos.${p}`)}</Tag>) : <span className="text-sm text-lilac">{t('posed.none')}</span>}
      </div>
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
        {POSITIONS.map((p) => {
          const on = mine.includes(p);
          const fit = positionFit(s, g, idol, p);
          const holder = holderOf(p);
          const unique = UNIQUE_POSITIONS.includes(p);
          return (
            <button
              key={p}
              className={`flex items-center gap-1.5 border-2 p-1.5 text-left transition-transform active:scale-95 ${on ? 'border-gold bg-violet' : 'border-violet bg-night hover:border-lilac'}`}
              aria-pressed={on}
              onClick={() => toggle(p)}
              data-testid={`pos-${p}`}
              title={holder && unique && !on ? t('posed.takeFrom', { name: s.idols[holder]?.stage_name ?? '' }) : undefined}
            >
              <PxIcon name={POS_ICON[p]} scale={2} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-tight font-bold">{on ? '✓ ' : ''}{t(`pos.${p}`)}</span>
                <span className="block truncate text-xs text-lilac">{holder && unique ? `↔ ${s.idols[holder]?.stage_name}` : unique ? t('posed.unique') : t('posed.multi')}</span>
              </span>
              <RankBadge rank={rankOf(fit)} small title={t('posed.fit')} />
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-lilac">{t('posed.hint')}</p>
    </div>
  );
}
import { calendar } from '@/engine';
import { BrandLogo } from './assets';

/** Riwayat brand ambassador idol (aktif, selesai, atau diputus). */
export function BrandHistoryList({ idol }: { idol: Idol }) {
  const { t } = useGameT();
  const list = [...(idol.brand_history ?? [])].reverse();
  const wk = (w: number) => {
    const c = calendar(Math.max(1, w));
    return t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth });
  };
  return (
    <div>
      <h3 className="mb-1 flex items-center gap-1 font-bold text-gold"><PxIcon name="crown" /> {t('brand.history')}</h3>
      {list.length ? (
        <ul className="flex flex-col gap-1">
          {list.map((h, k) => {
            const b = brandById(h.brand_id);
            if (!b) return null;
            return (
              <li key={k} className="flex items-center gap-2 border-2 border-violet bg-night/60 p-1 text-sm">
                <BrandLogo brand={b} scale={1} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{b.name} <span className="font-normal text-lilac">· {t(`brandcat.${b.category}`)}</span></div>
                  <div className="truncate text-xs text-lilac">{wk(h.start)} – {wk(h.end)}</div>
                </div>
                <Tag tone={h.status === 'active' ? 'mint' : h.status === 'done' ? 'sky' : 'ruby'}>{t(`brand.status.${h.status}`)}</Tag>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-lilac">{t('brand.noHistory')}</p>}
    </div>
  );
}

const BOND_COLOR: Record<string, string> = { enemy: '#E0475B', awkward: '#FF8C42', acquaint: '#B39DDB', friend: '#4FA3FF', best: '#5ED6A0', close: '#FFC857', dating: '#FF3E7F' };

/** Relasi idol ini dengan semua rekan agensi (−100 musuh … +100 sangat dekat). */
export function BondList({ s, idol }: { s: GameState; idol: Idol }) {
  const { t } = useGameT();
  const list = bondsOf(s, idol.id);
  if (!list.length) return null;
  return (
    <div>
      <h3 className="mb-1 flex items-center gap-1 font-bold text-gold"><PxIcon name="heart" /> {t('bond.title')}</h3>
      <ul className="flex flex-col gap-1">
        {list.slice(0, 12).map(({ other, bond }) => {
          const lb = bondLabel(bond);
          const pct = (bond.rel + 100) / 2;
          return (
            <li key={other.id} className="grid grid-cols-[auto_6rem_1fr_auto] items-center gap-2 text-sm">
              <Portrait app={other.appearance} outfit={outfitSprite(other)} scale={1} />
              <span className="truncate font-bold">{idolTag(s, other)}</span>
              <span className="relative h-2.5 bg-night" role="meter" aria-valuenow={Math.round(bond.rel)} aria-valuemin={-100} aria-valuemax={100} aria-label={other.stage_name}>
                <span className="absolute inset-y-0 left-1/2 w-px bg-lilac" aria-hidden />
                <span className="absolute inset-y-0 left-0" style={{ width: `${pct}%`, background: BOND_COLOR[lb] }} />
              </span>
              <span className="px-rarity w-28 text-right" style={{ color: BOND_COLOR[lb] }}>{lb === 'dating' ? '♥ ' : ''}{t(`bond.${lb}`)} {Math.round(bond.rel)}{bond.public ? ` · ${t('bond.public')}` : ''}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const INST_ICON = { guitar: '🎸', keyboard: '🎹', drum: '🥁', bass: '🎸' } as const;
const ROOM_ICON: Record<SessionRoom, string> = { vocal: 'mic', dance: 'dance-shoe', rap: 'music', studio: 'album', gym: 'stamina', content: 'camera' };

/** Pilih ruangan untuk sesi latihan langsung 10 detik. */
export function SessionPicker({ s, idol, onStart }: { s: GameState; idol: Idol; onStart?: () => void }) {
  const { t } = useGameT();
  const active = useSessions((x) => x.active[idol.id]);
  const start = useSessions((x) => x.start);
  const left = sessionsLeft(s, idol);
  const tired = idol.condition.stamina < SESSION_STAMINA + 2;
  const blocked = idol.condition.injury_weeks > 0 || tired || left <= 0 || (idol.status !== 'trainee' && idol.status !== 'active');
  return (
    <div>
      <div className="mb-1 flex items-center gap-2">
        <PxIcon name="clock" />
        <span className="flex-1 font-bold text-gold">{t('sess.title')}</span>
        <span className="text-sm text-lilac">{t('sess.left', { n: left })} · −{SESSION_STAMINA} {t('cond.stamina')}</span>
      </div>
      {active ? <p className="text-mint">{t('sess.running', { room: t(`fac.${active}`) })}</p> : (
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
          {SESSION_ROOMS.filter((r) => sessionRoomOpen(s, r)).map((r) => (
            <button key={r} className="flex items-center gap-2 border-2 border-violet bg-night p-1.5 text-left disabled:opacity-50" disabled={blocked} data-testid={`session-${r}`} onClick={() => { start(idol.id, r); onStart?.(); }}>
              <PxIcon name={ROOM_ICON[r]} scale={2} />
              <span className="min-w-0">
                <span className="block truncate font-bold">{t(`fac.${r}`)}</span>
                <span className="block truncate text-xs text-lilac">+{t(`stat.${SESSION_STATS[r].main}`)} · {SESSION_STATS[r].extra.map((k) => t(`stat.${k}`)).join(', ')}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {blocked && !active && <p className="mt-1 text-sm text-ruby">{left <= 0 ? t('err.sessionLimit', { n: 3 }) : idol.condition.injury_weeks > 0 ? t('err.injured') : t('err.tired')}</p>}
    </div>
  );
}

export function ActivitySelect({ idol }: { idol: Idol }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [open, setOpen] = useState(false);
  const cur = idol.activity;
  return (
    <div>
      <button className="flex min-h-11 w-full items-center gap-2 border-2 border-violet bg-night px-2 text-left transition-colors hover:border-gold" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={t('nav.schedule')}>
        <PxIcon name={ACTIVITY_ICON[cur]} scale={2} />
        <span className="flex-1 font-bold">{t(`act.${cur}`)}</span>
        <span className="text-lilac" aria-hidden>{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="px-pop mt-1 flex flex-col gap-1 border-2 border-violet bg-plum p-1.5">
          {ACTIVITY_GROUPS.map((g) => (
            <div key={g.key}>
              <div className="mb-0.5 text-xs text-lilac">{t(g.key)}</div>
              <div className="grid grid-cols-4 gap-1">
                {g.items.map((a) => (
                  <button
                    key={a}
                    className={`flex min-h-14 flex-col items-center justify-center gap-0.5 border-2 p-0.5 text-center text-xs leading-tight transition-transform active:scale-95 ${a === cur ? 'border-gold bg-violet text-gold' : 'border-violet bg-night hover:border-lilac'}`}
                    aria-pressed={a === cur}
                    onClick={() => {
                      void dispatch({ type: 'set_activity', idol_id: idol.id, activity: a });
                      setOpen(false);
                    }}
                  >
                    <PxIcon name={ACTIVITY_ICON[a]} scale={2} />
                    <span className="w-full truncate">{t(`act.${a}`)}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Sisa kontrak artis yang sudah debut (juga masa grup project). */
function ContractLeft({ s, idol }: { s: GameState; idol: Idol }) {
  const { t } = useGameT();
  return contractTerms(s, idol).map(({ kind, start, end }) => {
    const left = Math.max(0, end - s.week);
    const [y, m] = [Math.floor(left / 48), Math.floor((left % 48) / 4)];
    const span = [y && t('ctr.years', { n: y }), m && t('ctr.months', { n: m })].filter(Boolean).join(' ') || t('common.weeks', { n: left });
    const c = calendar(Math.max(1, end));
    const soon = left <= 24;
    return (
      <div key={`${kind}${end}`} className="flex items-center gap-2 border-2 border-violet bg-night/70 p-2" data-testid={`contract-${kind}`}>
        <PxIcon name="contract" scale={2} />
        <div className="min-w-0 flex-1">
          <div className="text-sm text-lilac">{t(`ctr.${kind}`)}</div>
          <div className={`text-lg leading-tight font-bold ${soon ? 'text-ruby' : 'text-gold'}`}>{left ? span : t('ctr.over')}</div>
          <div className="my-1 h-2 bg-night" aria-hidden><div className={`h-full ${soon ? 'bg-ruby' : 'bg-mint'}`} style={{ width: `${Math.min(100, (left / Math.max(1, end - start)) * 100)}%` }} /></div>
          {left > 0 && <div className="text-sm text-lilac">{t('ctr.until', { month: t(`month.${c.month}`), year: c.year })}</div>}
        </div>
      </div>
    );
  });
}

export function IdolProfile({ s, idol }: { s: GameState; idol: Idol }) {
  const { t, num, money } = useGameT();
  const g = idol.group_ids.map((id) => s.groups[id]).find(Boolean);
  const cond = idol.condition;
  const candidate = idol.status === 'candidate';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="p-1" style={{ background: RANK_STYLE[skillRank(idol)].bg }}><Portrait app={idol.appearance} outfit={outfitSprite(idol)} scale={3} /></span>
        <IdolSprite app={idol.appearance} outfit={outfitSprite(idol)} scale={3} injured={cond.injury_weeks > 0} anim={cond.stress > 70 ? 'sad' : 'idle'} />
        <div className="min-w-0 flex-1">
          <div className="text-2xl font-bold text-pink">{idolTag(s, idol)}</div>
          <div className="text-lilac">{idol.name} · {idol.age} · {t(`market.${idol.nationality}`)}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            <span className="inline-flex items-center gap-1 text-sm">{t('rank.skill')} <RankBadge rank={skillRank(idol)} /></span>
            <Tag tone="sky">{t('rank.fame')} {t(`fame.${fameRank(idol.personal_fame, s.agencies[s.player_agency_id]!.reputation)}`)}</Tag>
            <Tag>{t(`status.${idol.status}`)}</Tag>
            {cond.injury_weeks > 0 && <Tag tone="ruby">{t('status.injured')} · {t('common.weeks', { n: cond.injury_weeks })}</Tag>}
            {g && <Tag tone="pink">{g.name}</Tag>}
            {idol.nickname && <Tag tone="gold">♥ {t(`nick.${idol.nickname.id}`)}</Tag>}
            {idol.duels && <Tag tone="sky">{t('duel.record', { w: idol.duels[0], l: idol.duels[1] })}</Tag>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 text-center" data-testid="main-stats">
        {(['vocal', 'dance', 'rap'] as const).map((k) => (
          <div key={k} className="border-2 border-violet bg-night/70 p-1">
            <div className="text-sm text-lilac">{t(`stat.${k}`)}</div>
            <div className="text-2xl font-bold tabular-nums text-gold">{Math.round(idol.stats[k])}</div>
            <div className="text-xs text-lilac">↑ {idol.potential_seen[k][0]}–{idol.potential_seen[k][1]}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1 text-center" data-testid="inst-stats">
        {(['guitar', 'keyboard', 'drum', 'bass'] as const).map((k) => (
          <div key={k} className="border-2 border-violet bg-night/70 p-1">
            <div className="truncate text-sm text-lilac">{INST_ICON[k]} {t(`stat.${k}`)}</div>
            <div className="text-xl font-bold tabular-nums text-sky">{Math.round(idol.stats[k] ?? 0)}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {idol.traits.map((tr) => (
          <span key={tr} title={t(`trait.${tr}.d`)}>
            <Tag tone="violet">{t(`trait.${tr}`)}</Tag>
          </span>
        ))}
        {idol.positions.map((p) => (
          <Tag key={p} tone="mint">{t(`pos.${p}`)}</Tag>
        ))}
      </div>
      {!candidate && <ContractLeft s={s} idol={idol} />}
      {!candidate && (
        <div className="grid gap-1">
          <Bar label={t('cond.stamina')} value={cond.stamina} color={cond.stamina < 20 ? 'bg-ruby' : 'bg-mint'} hint="< 20: performa ×0,7 · < 5: risiko cedera" />
          <Bar label={t('cond.stress')} value={cond.stress} color={cond.stress > 70 ? 'bg-ruby' : 'bg-tangerine'} hint="> 70: risiko burnout · > 90: hiatus wajib" />
          <Bar label={t('cond.mood')} value={cond.mood} color="bg-gold" />
          <Bar label={t('cond.health')} value={cond.health} color="bg-sky" hint="< 40: tidak bisa tampil" />
          <Bar label={t('cond.loyalty')} value={idol.loyalty} color="bg-pink" />
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-lilac">{t('rank.legend')}</span>
        <RankLegend />
      </div>
      <div className="grid gap-1 sm:grid-cols-2 sm:gap-x-4">
        {STAT_KEYS.map((k) => (
          <StatRow key={k} label={t(`stat.${k}`)} value={idol.stats[k]} range={idol.potential_seen[k]} maxLabel={t('rank.max')} />
        ))}
      </div>
      <div className="text-sm text-lilac">
        {t('hud.fans')}: {num(idol.personal_fame)} · Talent ×{idol.talent}
        {idol.contract && ` · ${t('nav.agency')}: ${Math.round(idol.contract.agency_share * 100)}% · ${t('profile.debt')} ${money(idol.contract.debt)}`}
        {g && ` · ${num(groupFans(g))}`}
      </div>
    </div>
  );
}

export function IdolPanel({ s, id }: { s: GameState; id: string }) {
  const { t } = useGameT();
  const [tab, setTab] = useState<'profile' | 'works'>('profile');
  const close = () => useGame.getState().selectIdol(null);
  const idol = s.idols[id];
  if (!idol) return null;
  const mine = idol.agency_id === s.player_agency_id;
  return (
    <Modal title={idolTag(s, idol)} onClose={close} wide>
      {idol.status !== 'candidate' && (
        <div className="mb-2 grid grid-cols-2 gap-1" role="tablist">
          {(['profile', 'works'] as const).map((x) => (
            <button key={x} role="tab" aria-selected={tab === x} className={`min-h-11 border-2 font-bold ${tab === x ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setTab(x)} data-testid={`ptab-${x}`}>{t(`cr.tab.${x}`)}</button>
          ))}
        </div>
      )}
      {tab === 'works' && idol.status !== 'candidate' ? <IdolWorksTab s={s} idol={idol} /> : <>
      <IdolProfile s={s} idol={idol} />
      {mine && idol.group_ids.length > 0 && (
        <div className="mt-3">
          <PositionEditor s={s} idol={idol} />
        </div>
      )}
      {mine && idol.status !== 'candidate' && (
        <div className="mt-3">
          <BondList s={s} idol={idol} />
        </div>
      )}
      {mine && idol.status !== 'candidate' && (
        <div className="mt-3">
          <SessionPicker s={s} idol={idol} onStart={close} />
        </div>
      )}
      {mine && idol.status !== 'candidate' && (
        <div className="mt-3">
          <label className="mb-1 block text-gold">{t('nav.schedule')}</label>
          <ActivitySelect idol={idol} />
          <p className="mt-1 text-sm text-lilac">→ {t(`fac.${activityTarget(s, idol).room}`)}</p>
        </div>
      )}
      </>}
    </Modal>
  );
}

/** Tab Karya: ciptaan sendiri, diskografi grup, dan riwayat kegiatan (akting, MC, brand) beserta hasilnya. */
function IdolWorksTab({ s, idol }: { s: GameState; idol: Idol }) {
  const { t, num } = useGameT();
  const mine = (s.creations ?? []).filter((c) => c.idol_id === idol.id).reverse();
  const disco = Object.values(s.releases).filter((r) => idol.group_ids.includes(r.group_id) && r.release_week >= (idol.joined_week ?? 0)).sort((a, b) => b.release_week - a.release_week);
  return (
    <div className="flex flex-col gap-3">
      <section>
        <h3 className="mb-1 font-bold text-gold">{t('cr.own')} ({mine.length})</h3>
        {mine.length ? <div className="grid gap-1 sm:grid-cols-2">{mine.map((c) => <CreationRow key={c.id} s={s} c={c} />)}</div> : <p className="text-sm text-lilac">{t('cr.none')}</p>}
      </section>
      <section>
        <h3 className="mb-1 font-bold text-gold">{t('cr.disco')} ({disco.length})</h3>
        {disco.length ? (
          <ul className="grid gap-1">
            {disco.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 bg-night/60 p-2">
                <span aria-hidden>💿</span><b className="min-w-0 flex-1 truncate">“{r.title}”</b>
                <Tag>{s.groups[r.group_id]?.name}</Tag>
                {r.producer_id === idol.id && <Tag tone="gold">{t('cr.selfMade')}</Tag>}
                <span className="text-sm text-lilac">{t(`format.${r.format}`)} · {r.first_week_sales ? `💿 ${num(r.first_week_sales)}` : `▶ ${num(r.streams_total)}`}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-lilac">{t('cr.none')}</p>}
      </section>
      {!!idol.survival_history?.length && (
        <section>
          <h3 className="mb-1 font-bold text-gold">{t('scut.history')} ({idol.survival_history.length})</h3>
          <ul className="grid gap-1">
            {idol.survival_history.map((h) => (
              <li key={h.year} className="flex flex-wrap items-center gap-2 bg-night/60 p-2" data-testid="surv-history">
                <ShowBadge year={h.year} scale={1} />
                <span className="text-sm text-lilac">{t('aw.year', { y: h.year })}</span>
                <span className="flex-1" />
                <Tag tone={h.result === 'debut' ? 'gold' : 'ruby'}>{t(h.result === 'debut' ? 'scut.hDebut' : 'scut.hOut', { rank: h.rank, ep: h.episode })}</Tag>
              </li>
            ))}
          </ul>
        </section>
      )}
      <WorkLog s={s} list={idolWorks(s, idol.id)} />
      <BrandHistoryList idol={idol} />
    </div>
  );
}

export function RoomPanel({ s, room }: { s: GameState; room: string }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const close = () => useGame.getState().selectRoom(null);
  const a = s.agencies[s.player_agency_id]!;
  const fac: FacilityId = room === 'lobby' || room === 'office' || room === 'shop' ? 'building' : (room as FacilityId);
  const sessionRoom = (SESSION_ROOMS as string[]).includes(room) ? (room as SessionRoom) : null;
  const roster = Object.values(s.idols).filter((i) => i.agency_id === a.id && (i.status === 'trainee' || i.status === 'active'));
  const sales = s.shop_sales ?? [];
  const lvl = a.facilities[fac];
  const people = Object.values(s.idols).filter((i) => i.agency_id === a.id && (i.status === 'trainee' || i.status === 'active' || i.status === 'hiatus') && activityTarget(s, i).room === (room as RoomId));
  const cost = facilityCost(lvl);
  return (
    <Modal
      title={t('bld.room', { room: t(`fac.${room}`), level: lvl })}
      onClose={close}
      actions={
        lvl < balance.facility_max_level ? (
          <button className="px-btn" disabled={a.money < cost} onClick={() => dispatch({ type: 'upgrade_facility', facility: fac })}>
            {t('bld.upgrade', { cost: money(cost).replace('₩', '') })}
          </button>
        ) : (
          <span className="text-gold">{t('bld.max')}</span>
        )
      }
    >
      <p className="mb-2">{room === 'shop' ? t('shop.d') : room === 'lobby' ? t('lobby.d') : room === 'office' ? t('ceo.d') : t(`fac.${fac}.d`)}</p>
      <div className="mb-2 flex items-center gap-1" aria-hidden>
        {Array.from({ length: balance.facility_max_level }, (_, k) => <span key={k} className={`h-3 flex-1 ${k < lvl ? 'bg-gold' : 'bg-night'}`} />)}
        <b className="ml-1 text-sm text-gold">Lv {lvl}/{balance.facility_max_level}</b>
      </div>
      {roomBonusPct(a, fac, balance.facility_max_level) > 0 && (
        <p className="mb-2 text-sm text-mint" data-testid="room-bonus">
          {fac === 'building' ? t('bld.buildingBonus', { n: roomBonusPct(a, fac) }) : t('bld.trainBonus', { n: roomBonusPct(a, fac) })}
          {lvl < balance.facility_max_level ? ` · ${t('bld.nextBonus', { n: roomBonusPct(a, fac, lvl + 1) })}` : ''}
        </p>
      )}
      {room === 'shop' && (
        <div className="mb-2 grid grid-cols-2 gap-2 text-sm">
          <div className="border-2 border-violet p-2">{t('shop.lastWeek')}<div className="text-lg font-bold text-gold">{(sales[sales.length - 1] ?? 0).toLocaleString()} pcs</div></div>
          <div className="border-2 border-violet p-2">{t('shop.forecast')}<div className="text-lg font-bold text-mint">{money(shopUnits(s) * MERCH_PRICE * 0.4)}</div></div>
        </div>
      )}
      <p className="text-lilac">{t('bld.people', { names: people.map((p) => p.stage_name).join(', ') || '—' })}</p>
      {sessionRoom && sessionRoomOpen(s, sessionRoom) && roster.length > 0 && (
        <div className="mt-3">
          <h3 className="mb-1 font-bold text-gold">{t('sess.here')}</h3>
          <div className="flex flex-wrap gap-1">
            {roster.map((i) => {
              const ok = sessionsLeft(s, i) > 0 && i.condition.stamina >= SESSION_STAMINA + 2 && i.condition.injury_weeks <= 0;
              return <button key={i.id} className="px-btn secondary" disabled={!ok} onClick={() => useSessions.getState().start(i.id, sessionRoom)}>{i.stage_name} · {sessionsLeft(s, i)}</button>;
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
