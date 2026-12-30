'use client';
import { useState } from 'react';
import { calendar } from '@/engine';
import { hubData } from '@/data/catalog';
import { CAREERS, careerFit, type Career } from '@/engine/alumni';
import { balance, makeRng, player } from '@/engine/core';
import { cafeUpgradeCost, friendCode, legacyOf, museumGroups, myActive } from '@/engine/hub';
import { groupFans, makeAppearance } from '@/engine/idol';
import { members } from '@/engine/group';
import { STICKERS, type Memory } from '@/engine/memories';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { AlbumCover, Logo } from '../assets';
import { Bar, Card, IdolSprite, Modal, Portrait, PxIcon, Tag, useGameT } from '../kit';
import { PerformanceView } from '../PerformanceView';
import { DrinkArt, Empty, GroupChips, IdolPick, type HubProps } from './art';

const CAREER_ICON: Record<Career, string> = { trainer: 'mic', actor: 'film', producer: 'album', mc: 'tv', ceo: 'building' };

export function AlumniTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [pick, setPick] = useState<string>();
  const [career, setCareer] = useState<Career>('trainer');
  const [sure, setSure] = useState(false);
  const list = s.hub?.alumni ?? [];
  const idols = [...new Map(myActive(s).flatMap((g) => members(s, g)).filter((i) => i.agency_id === s.player_agency_id && !i.loan_from).map((i) => [i.id, i])).values()];
  const i = s.idols[pick ?? ''];
  return (
    <div className="flex flex-col gap-3">
      {!list.length && <Empty icon="user">{t('alu.empty')}</Empty>}
      <div className="grid gap-2 md:grid-cols-2">
        {list.map((a) => {
          const x = s.idols[a.idol_id];
          if (!x) return null;
          const wait = a.next - s.week;
          return (
            <Card key={a.idol_id} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className="bg-violet/60"><IdolSprite app={x.appearance} outfit={outfitSprite(x)} anim="wave" scale={2} /></div>
                <div className="min-w-0 flex-1"><b className="block truncate text-lg">{x.stage_name}</b><span className="flex items-center gap-1 text-gold"><PxIcon name={CAREER_ICON[a.career]} /> {t(`alu.c.${a.career}`)}</span><span className="text-lilac">{t('alu.ex', { group: s.groups[x.past_groups?.at(-1) ?? '']?.name ?? '-' })}</span></div>
              </div>
              <Bar value={a.bond} color="bg-pink" label={t('alu.bond')} />
              {a.last && a.last.week === s.week && <p className="text-mint">{t(a.last.key, { name: x.stage_name })}</p>}
              <div className="flex flex-wrap gap-1">
                <button className="px-btn" disabled={wait > 0} onClick={() => dispatch({ type: 'alumni_meet', idol_id: x.id })} data-testid="alumni-meet">{wait > 0 ? t('hub.wait', { n: wait }) : t('alu.meet')}</button>
                {a.career === 'trainer' && <button className={`px-btn ${a.hired ? 'gold' : 'secondary'}`} onClick={() => dispatch({ type: 'alumni_hire', idol_id: x.id, on: !a.hired })} data-testid="alumni-hire">{t(a.hired ? 'alu.fire' : 'alu.hire', { m: money(balance.hub.trainer_salary) })}</button>}
              </div>
            </Card>
          );
        })}
      </div>
      <Card className="flex flex-col gap-2">
        <b className="text-gold">{t('alu.farewell')}</b>
        <p>{t('alu.farewellInfo')}</p>
        {idols.length ? <IdolPick idols={idols} value={pick} onPick={setPick} testid="retire-idol" /> : <Empty icon="user">{t('hub.needGroup')}</Empty>}
        {i && (
          <>
            <div className="grid gap-1 sm:grid-cols-5">
              {CAREERS.map((c) => <button key={c} aria-pressed={career === c} className={`px-btn flex items-center gap-1 ${career === c ? 'gold' : 'secondary'}`} onClick={() => setCareer(c)}><PxIcon name={CAREER_ICON[c]} /> {t(`alu.c.${c}`)} {careerFit(i, c)}</button>)}
            </div>
            <p className="text-lilac">{t(`alu.d.${career}`)}</p>
            <button className="px-btn" onClick={() => setSure(true)} data-testid="retire-open">{t('alu.go', { name: i.stage_name })}</button>
          </>
        )}
      </Card>
      {sure && i && (
        <Modal title={t('alu.go', { name: i.stage_name })} onClose={() => setSure(false)} actions={<><button className="px-btn secondary" onClick={() => setSure(false)}>{t('common.cancel')}</button><button className="px-btn" onClick={async () => { const ok = await dispatch({ type: 'retire_idol', idol_id: i.id, career }); setSure(false); if (ok) setPick(undefined); }} data-testid="retire-yes">{t('common.confirm')}</button></>}>
          <div className="flex justify-center"><IdolSprite app={i.appearance} outfit={outfitSprite(i, 'stage')} anim="wave" scale={4} /></div>
          <p>{t('alu.sure', { name: i.stage_name, career: t(`alu.c.${career}`) })}</p>
        </Modal>
      )}
    </div>
  );
}

const MEM_BG: Record<string, string> = { debut: '#7A5FA3', win: '#B9852A', chart: '#3F6FC4', award: '#8A6B14', disband: '#4B4B5E', retire: '#4F6F8F', reunion: '#C2447A', concert: '#8A3B6B', soldout: '#C2447A', sports: '#2F8F7A', lore: '#3A2A6B', swap: '#C46A2F', musical: '#8A3B8F', capsule: '#4B6FA8' };
const PASTEL = '#7A5FA3';
function Photo({ m, scale = 2 }: { m: Memory; scale?: number }) {
  return (
    <div className="relative flex min-h-24 items-end justify-center overflow-hidden" style={{ background: `linear-gradient(${MEM_BG[m.kind] ?? PASTEL}, #1b1429)` }}>
      {m.cast.map((c, n) => <div key={n} className={n ? '-ml-4' : ''}><IdolSprite app={c.app} outfit={c.outfit} anim={m.kind === 'disband' ? 'sad' : 'idle'} scale={scale} title={c.name} /></div>)}
      {m.sticker && <span className="absolute top-1 right-1"><PxIcon name={m.sticker} scale={3} /></span>}
    </div>
  );
}
export function MemoryTab({ s }: HubProps) {
  const { t, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [sticker, setSticker] = useState<(typeof STICKERS)[number] | null>(null);
  const list = [...(s.hub?.memories ?? [])].reverse();
  const date = (w: number) => { const c = calendar(w); return t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth }); };
  const line = (m: Memory) => t(`mem.${m.kind}`, { ...m.vars, ...(typeof m.vars.nick === 'string' ? { nick: t(`nick.${m.vars.nick}`) } : {}), ...(typeof m.vars.flavor === 'string' ? { flavor: t(`snk.f.${m.vars.flavor}`) } : {}), ...(typeof m.vars.venue === 'string' ? { venue: t(`venue.${m.vars.venue}`) } : {}), ...(m.kind === 'sports' ? { event: t(`sport.${m.vars.event}`) } : {}), ...(m.kind === 'win' ? { show: t(`show.${m.vars.show}`) } : {}), ...(typeof m.vars.ceremony === 'string' ? { ceremony: t(`ceremony.${m.vars.ceremony}`) } : {}), ...(m.vars.n !== undefined ? { n: num(Number(m.vars.n)) } : {}), ...(m.vars.att !== undefined ? { att: num(Number(m.vars.att)) } : {}) });
  const cur = list.find((m) => m.id === open);
  if (!list.length) return <Empty icon="camera">{t('mem.empty')}</Empty>;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="memories">
      {list.map((m, n) => (
        <button key={m.id} onClick={() => { setOpen(m.id); setNote(m.note ?? ''); setSticker(m.sticker ?? null); }} className={`flex flex-col gap-2 bg-[#FFF9EE] p-2 pb-3 text-left text-[#3A2418] shadow-[4px_4px_0_0_#1b1429] ${n % 2 ? 'sm:rotate-1' : 'sm:-rotate-1'}`}>
          <Photo m={m} />
          <b className="leading-tight">{line(m)}</b>
          {m.note && <span className="italic">“{m.note}”</span>}
          <span className="text-sm">{date(m.week)}</span>
        </button>
      ))}
      {cur && (
        <Modal title={date(cur.week)} onClose={() => setOpen(null)} actions={<button className="px-btn" onClick={async () => { if (await dispatch({ type: 'memory_edit', id: cur.id, sticker, note })) setOpen(null); }} data-testid="memory-save">{t('mem.save')}</button>}>
          <Photo m={{ ...cur, sticker: sticker ?? undefined }} scale={2} />
          <p className="my-2">{line(cur)}</p>
          <div className="mb-2 flex flex-wrap gap-1">{STICKERS.map((x) => <button key={x} aria-label={t(`mem.s.${x}`)} aria-pressed={sticker === x} className={`px-btn ${sticker === x ? 'gold' : 'secondary'}`} onClick={() => setSticker(sticker === x ? null : x)}><PxIcon name={x} scale={2} /></button>)}</div>
          <input className="px-input w-full" maxLength={60} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('mem.note')} aria-label={t('mem.note')} />
        </Modal>
      )}
    </div>
  );
}

export function CafeTab({ s }: HubProps) {
  const { t, money, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const c = s.hub?.cafe;
  const [menu, setMenu] = useState<string[]>(c?.menu ?? []);
  const cost = cafeUpgradeCost(s);
  const upgrade = cost !== null && <button className="px-btn" disabled={player(s).money < cost} onClick={async () => { if ((await dispatch({ type: 'cafe_upgrade' })) && !c) setMenu(useGame.getState().state?.hub?.cafe?.menu ?? []); }} data-testid="cafe-upgrade">{t(c ? 'cafe.upgrade' : 'cafe.open', { m: money(cost) })}</button>;
  if (!c) return <Card className="flex flex-col gap-3"><p>{t('cafe.intro')}</p><div className="flex justify-center gap-2">{hubData().menu.slice(0, 4).map((d) => <DrinkArt key={d.id} color={d.color} top={d.top} label={t(`cafe.i.${d.id}`)} />)}</div>{upgrade}</Card>;
  const staff = s.idols[c.staff ?? ''];
  const idols = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && ['active', 'trainee'].includes(i.status));
  const rng = makeRng(s.week * 77 + s.seed);
  const queue = Array.from({ length: Math.min(6, 2 + c.level + (c.last?.hits ?? 0)) }, () => makeAppearance(rng, rng.chance(0.6) ? 'female' : 'male', 'KR'));
  const changed = menu.join() !== c.menu.join();
  const toggle = (id: string) => setMenu(menu.includes(id) ? menu.filter((x) => x !== id) : [...menu, id].slice(-3));
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-2">
        <div className="relative overflow-hidden border-4 border-[#1b1429]" style={{ background: 'linear-gradient(#FFD9A8 0 62%, #A86B42 62%)' }}>
          <div className="flex justify-center gap-0 pt-2" aria-hidden>{Array.from({ length: 9 }, (_, n) => <span key={n} className="h-5 w-10" style={{ background: n % 2 ? '#FFF9EE' : '#FF6FA8' }} />)}</div>
          <p className="mt-1 text-center font-bold text-[#3A2418]">{player(s).name} Café</p>
          <div className="flex items-end justify-between px-2">
            <div className="flex flex-col items-center">
              {staff ? <IdolSprite app={staff.appearance} outfit={outfitSprite(staff)} anim="wave" scale={2} /> : <span className="h-16" />}
              <div className="flex border-4 border-[#1b1429] bg-[#6B3F2A] p-1">{c.menu.map((id) => { const d = hubData().menu.find((x) => x.id === id)!; return <DrinkArt key={id} color={d.color} top={d.top} label={t(`cafe.i.${id}`)} size={26} />; })}</div>
            </div>
            <div className="flex">{queue.map((a, n) => <div key={n} className={n ? '-ml-2' : ''}><IdolSprite app={a} outfit={null} anim={n % 2 ? 'wave' : 'idle'} scale={1.5} title={t('cafe.guest')} /></div>)}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2"><Tag tone="gold">{t('cafe.level', { n: c.level })}</Tag><Tag tone="pink">{t('cafe.taste', { x: t(`cafe.t.${c.taste}`) })}</Tag></div>
        {c.last ? <p>{t('cafe.last', { n: num(c.last.visitors), m: money(c.last.profit) })}</p> : <p className="text-lilac">{t('cafe.first')}</p>}
        <p className="text-lilac">{t('cafe.total', { m: money(c.total) })}</p>
        {upgrade}
      </Card>
      <Card className="flex flex-col gap-2">
        <b className="text-gold">{t('cafe.menu', { n: menu.length })}</b>
        <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
          {hubData().menu.map((d) => <button key={d.id} aria-pressed={menu.includes(d.id)} onClick={() => toggle(d.id)} data-testid="cafe-item" className={`flex flex-col items-center gap-1 border-4 p-1 ${menu.includes(d.id) ? 'border-gold bg-violet' : 'border-violet bg-night/70'}`}><DrinkArt color={d.color} top={d.top} label="" size={40} /><span className="text-center leading-tight">{t(`cafe.i.${d.id}`)}</span><span className={`text-sm ${d.tag === c.taste ? 'text-mint' : 'text-lilac'}`}>{t(`cafe.t.${d.tag}`)}</span></button>)}
        </div>
        <button className="px-btn" disabled={menu.length !== 3 || !changed} onClick={() => dispatch({ type: 'cafe_set', menu, staff_id: c.staff ?? null })} data-testid="cafe-save">{t('cafe.save')}</button>
        <b className="text-gold">{t('cafe.staff')}</b>
        <p className="text-lilac">{t('cafe.staffInfo')}</p>
        <IdolPick idols={idols} value={c.staff} onPick={(id) => dispatch({ type: 'cafe_set', menu: c.menu, staff_id: c.staff === id ? null : id })} sub={(i) => t('live.stamina', { n: Math.round(i.condition.stamina) })} />
      </Card>
    </div>
  );
}

export function FriendTab({ s }: HubProps) {
  const { t, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const toast = useGame((x) => x.toast);
  const groups = myActive(s);
  const [gid, setGid] = useState<string | undefined>(groups[0]?.id);
  const [code, setCode] = useState('');
  const mine = gid && groups.some((g) => g.id === gid) ? friendCode(s, gid) : '';
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-2">
        <b className="text-gold">{t('fr.mine')}</b>
        <p>{t('fr.mineInfo')}</p>
        {groups.length ? (
          <>
            <GroupChips groups={groups} value={gid} onPick={setGid} />
            <textarea className="px-input h-20 w-full text-base" readOnly value={mine} aria-label={t('fr.mine')} onFocus={(e) => e.target.select()} data-testid="friend-mine" />
            <button className="px-btn" onClick={() => navigator.clipboard.writeText(mine).then(() => toast({ key: 'fr.copied', tone: 'good' }), () => toast({ key: 'fr.copyFail', tone: 'error' }))}>{t('fr.copy')}</button>
          </>
        ) : <Empty icon="fans">{t('hub.needGroup')}</Empty>}
      </Card>
      <Card className="flex flex-col gap-2">
        <b className="text-gold">{t('fr.add', { n: s.hub?.friends?.length ?? 0, max: balance.hub.friends_max })}</b>
        <p>{t('fr.addInfo')}</p>
        <textarea className="px-input h-20 w-full text-base" value={code} maxLength={6000} onChange={(e) => setCode(e.target.value)} placeholder="KAS1.…" aria-label={t('fr.paste')} data-testid="friend-code" />
        <button className="px-btn" disabled={code.trim().length < 10} onClick={async () => { if (await dispatch({ type: 'import_friend', code: code.trim() })) setCode(''); }} data-testid="friend-add">{t('fr.go')}</button>
      </Card>
      {(s.hub?.friends ?? []).map((f) => {
        const g = s.groups[f.group_id];
        return g && (
          <Card key={f.group_id} className="flex flex-col gap-2">
            <div className="flex items-center gap-2"><Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /><div className="min-w-0 flex-1"><b className="block truncate">{g.name}</b><span className="text-lilac">{s.agencies[f.agency_id]?.name}</span></div><Tag tone="pink">{t('fr.fans', { n: num(groupFans(g)) })}</Tag></div>
            <PerformanceView options={{ backdrop: 'music_show', anim: 'dance-2', members: members(s, g).map((i) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage') })), crowd: 0.6, accent: g.official_colors[0] }} />
          </Card>
        );
      })}
    </div>
  );
}

export function MuseumTab({ s }: HubProps) {
  const { t, num, money } = useGameT();
  const groups = museumGroups(s);
  const best = Object.values(s.releases).filter((r) => r.agency_id === s.player_agency_id && s.groups[r.group_id]).sort((a, b) => b.wins - a.wins || b.score.total - a.score.total).slice(0, 4);
  const legends = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id || i.past_groups?.some((id) => s.groups[id]?.agency_id === s.player_agency_id)).filter((i) => i.personal_fame > 0).sort((a, b) => b.personal_fame - a.personal_fame).slice(0, 5);
  const l = legacyOf(s);
  const old = s.hub?.legacy;
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col items-center gap-2 border-gold text-center"><PxIcon name="trophy" scale={5} /><b className="text-2xl text-gold">{num(s.counters.trophies_total)}</b><span>{t('mus.trophies')}</span></Card>
      {!groups.length && <Empty icon="trophy">{t('mus.empty')}</Empty>}
      <div className="grid gap-2 sm:grid-cols-2">
        {groups.map((g) => <Card key={g.id} className="flex items-center gap-2"><Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /><div className="min-w-0 flex-1"><b className="block truncate">{g.name}</b><span className="text-lilac">{t('mus.group', { n: g.trophies, f: num(groupFans(g)) })}</span></div>{g.status === 'disbanded' && <Tag tone="gold">{t('mus.legend')}</Tag>}</Card>)}
      </div>
      {best.length > 0 && <Card><b className="text-gold">{t('mus.best')}</b><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{best.map((r) => <div key={r.id} className="flex flex-col items-center bg-night/60 p-2 text-center"><AlbumCover s={s} g={s.groups[r.group_id]!} title={r.title} concept={r.concept} seed={r.cover_seed} scale={2} /><b className="w-full truncate">{r.title}</b><span className="text-lilac">{t('mus.wins', { n: r.wins })}</span></div>)}</div></Card>}
      {legends.length > 0 && <Card><b className="text-gold">{t('mus.legends')}</b><div className="mt-2 flex flex-wrap gap-2">{legends.map((i) => <div key={i.id} className="flex w-20 flex-col items-center border-4 border-gold bg-night/60 p-1"><Portrait app={i.appearance} outfit={outfitSprite(i, 'stage')} scale={2} /><span className="w-full truncate text-center">{i.stage_name}</span></div>)}</div></Card>}
      <Card className="flex flex-col gap-2">
        <b className="text-gold">{t('mus.gen')}</b>
        <p>{t('mus.genInfo')}</p>
        {l ? <p className="text-mint">{t('mus.bring', { m: money(l.money), r: l.reputation })}</p> : <p className="text-pink">{t('mus.soon')}</p>}
        {old && <>{old.halls.map((h, n) => <div key={n} className="bg-night/60 p-2"><b>{t('mus.hall', { n: n + 1, agency: h.agency })}</b> <span className="text-lilac">{t('mus.hallInfo', { y: h.years, n: h.trophies })}</span><div className="mt-1 flex flex-wrap gap-2">{h.groups.map((g) => <Logo key={g.name} name={g.name} color={g.color} style={g.logo} scale={1} />)}</div></div>)}</>}
      </Card>
    </div>
  );
}
