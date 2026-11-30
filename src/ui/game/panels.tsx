'use client';
import { ACTIVITIES, STAT_KEYS, type FacilityId, type GameState, type Idol } from '@/engine';
import { fameRank, skillRank, groupFans } from '@/engine/idol';
import { facilityCost } from '@/engine/finance';
import { outfitSprite } from '@/engine/style';
import { activityTarget, type RoomId } from '@/scenes/building';
import { useGame } from '@/game/store';
import { Bar, IdolSprite, Modal, Portrait, Tag, useGameT } from './kit';

export function ActivitySelect({ idol }: { idol: Idol }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  return (
    <select
      className="px-input w-full"
      value={idol.activity}
      aria-label={t('nav.schedule')}
      onChange={(e) => dispatch({ type: 'set_activity', idol_id: idol.id, activity: e.target.value as Idol['activity'] })}
    >
      {ACTIVITIES.map((a) => (
        <option key={a} value={a}>
          {t(`act.${a}`)}
        </option>
      ))}
    </select>
  );
}

export function IdolProfile({ s, idol }: { s: GameState; idol: Idol }) {
  const { t, num, money } = useGameT();
  const g = idol.group_ids.map((id) => s.groups[id]).find(Boolean);
  const cond = idol.condition;
  const candidate = idol.status === 'candidate';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Portrait app={idol.appearance} outfit={outfitSprite(idol)} scale={3} />
        <IdolSprite app={idol.appearance} outfit={outfitSprite(idol)} scale={3} injured={cond.injury_weeks > 0} anim={cond.stress > 70 ? 'sad' : 'idle'} />
        <div className="min-w-0 flex-1">
          <div className="text-2xl font-bold text-pink">{idol.stage_name}</div>
          <div className="text-lilac">{idol.name} · {idol.age} · {t(`market.${idol.nationality}`)}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            <Tag tone="gold">{t('rank.skill')} {skillRank(idol)}</Tag>
            <Tag tone="sky">{t('rank.fame')} {t(`fame.${fameRank(idol.personal_fame, s.agencies[s.player_agency_id]!.reputation)}`)}</Tag>
            <Tag>{t(`status.${idol.status}`)}</Tag>
            {cond.injury_weeks > 0 && <Tag tone="ruby">{t('status.injured')} · {t('common.weeks', { n: cond.injury_weeks })}</Tag>}
            {g && <Tag tone="pink">{g.name}</Tag>}
          </div>
        </div>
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
      {!candidate && (
        <div className="grid gap-1">
          <Bar label={t('cond.stamina')} value={cond.stamina} color={cond.stamina < 20 ? 'bg-ruby' : 'bg-mint'} hint="< 20: performa ×0,7 · < 5: risiko cedera" />
          <Bar label={t('cond.stress')} value={cond.stress} color={cond.stress > 70 ? 'bg-ruby' : 'bg-tangerine'} hint="> 70: risiko burnout · > 90: hiatus wajib" />
          <Bar label={t('cond.mood')} value={cond.mood} color="bg-gold" />
          <Bar label={t('cond.health')} value={cond.health} color="bg-sky" hint="< 40: tidak bisa tampil" />
          <Bar label={t('cond.loyalty')} value={idol.loyalty} color="bg-pink" />
        </div>
      )}
      <div className="grid gap-1 sm:grid-cols-2 sm:gap-x-4">
        {STAT_KEYS.map((k) => (
          <Bar key={k} label={t(`stat.${k}`)} value={idol.stats[k]} range={idol.potential_seen[k]} color="bg-pink" hint={`Potensi ${idol.potential_seen[k][0]}–${idol.potential_seen[k][1]}`} />
        ))}
      </div>
      <div className="text-sm text-lilac">
        {t('hud.fans')}: {num(idol.personal_fame)} · Talent ×{idol.talent}
        {idol.contract && ` · ${t('nav.agency')}: ${Math.round(idol.contract.agency_share * 100)}% · debt ${money(idol.contract.debt)}`}
        {g && ` · ${num(groupFans(g))}`}
      </div>
    </div>
  );
}

export function IdolPanel({ s, id }: { s: GameState; id: string }) {
  const { t } = useGameT();
  const close = () => useGame.getState().selectIdol(null);
  const idol = s.idols[id];
  if (!idol) return null;
  const mine = idol.agency_id === s.player_agency_id;
  return (
    <Modal title={idol.stage_name} onClose={close} wide>
      <IdolProfile s={s} idol={idol} />
      {mine && idol.status !== 'candidate' && (
        <div className="mt-3">
          <label className="mb-1 block text-gold">{t('nav.schedule')}</label>
          <ActivitySelect idol={idol} />
          <p className="mt-1 text-sm text-lilac">→ {t(`fac.${activityTarget(s, idol).room}`)}</p>
        </div>
      )}
    </Modal>
  );
}

export function RoomPanel({ s, room }: { s: GameState; room: string }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const close = () => useGame.getState().selectRoom(null);
  const a = s.agencies[s.player_agency_id]!;
  const fac: FacilityId = room === 'lobby' || room === 'office' ? 'building' : (room as FacilityId);
  const lvl = a.facilities[fac];
  const people = Object.values(s.idols).filter((i) => i.agency_id === a.id && (i.status === 'trainee' || i.status === 'active' || i.status === 'hiatus') && activityTarget(s, i).room === (room as RoomId));
  const cost = facilityCost(lvl);
  return (
    <Modal
      title={t('bld.room', { room: t(`fac.${room}`), level: lvl })}
      onClose={close}
      actions={
        lvl < 5 ? (
          <button className="px-btn" disabled={a.money < cost} onClick={() => dispatch({ type: 'upgrade_facility', facility: fac })}>
            {t('bld.upgrade', { cost: money(cost).replace('₩', '') })}
          </button>
        ) : (
          <span className="text-gold">{t('bld.max')}</span>
        )
      }
    >
      <p className="mb-2">{t(`fac.${fac}.d`)}</p>
      <p className="text-lilac">{t('bld.people', { names: people.map((p) => p.stage_name).join(', ') || '—' })}</p>
    </Modal>
  );
}
