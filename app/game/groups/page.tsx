'use client';
import { ArtistGradeBadge } from '@/ui/game/rank';
import { artistGradeInfo } from '@/engine/grade';
import { useState } from 'react';
import { CONCEPTS, GROUP_FOCUS, INSTRUMENTS, type GroupFocus, POSITIONS, type Concept, type Group, type Idol, type Position } from '@/engine';
import { chemistry, members, relation, groupType } from '@/engine/group';
import { groupFans, groupReputation, idolLevel, skillRank } from '@/engine/idol';
import { survivalBusy } from '@/engine/stage';
import { RankBadge } from '@/ui/game/rank';
import { hasUnlock, unlockLevel } from '@/engine/levels';
import { FOCUS_MAX, focusGroupIds } from '@/engine/focus';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, IdolSprite, Modal, PageTitle, Portrait, Tag, useGameT, PxIcon } from '@/ui/game/kit';
import { EraBand } from '@/ui/game/Era';
import { GroupStick, Lightstick, Logo } from '@/ui/game/assets';
import { LIGHTSTICK_SHAPES, LOGO_STYLES } from '@/sprites/assets';
import { GROUP_COLORS } from '@/ui/game/palette';
import { GroupExit } from '@/ui/game/GroupExit';
import { HiatusButton } from '@/ui/game/Hiatus';
import { ManagerProposals, ManagerRow } from '@/ui/game/Manager';
import { WorkLog } from '@/ui/game/WorkResults';
import { groupWorks } from '@/engine/works';

const COLORS = GROUP_COLORS;
const LS = LIGHTSTICK_SHAPES;

const bestInst = (i: Idol) => [...INSTRUMENTS].sort((a, b) => (i.stats[b] ?? 0) - (i.stats[a] ?? 0))[0]!;

function CreateGroup() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const free = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active') && !i.group_ids.some((g) => s.groups[g]?.status !== 'disbanded' && s.groups[g]?.type !== 'unit' && s.groups[g]?.type !== 'project'));
  const debuted = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && i.status === 'active');
  const [mode, setMode] = useState<'group' | 'solo' | 'unit'>('group');
  const [gender, setGender] = useState<'female' | 'male' | 'mixed'>('female');
  const [style, setStyle] = useState<'idol' | 'band'>('idol');
  const [focus, setFocus] = useState<GroupFocus>('KR');
  const busy = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && survivalBusy(s, i));
  const unit = mode === 'unit';
  const solo = mode === 'solo';
  // debut solo: boleh idol mana saja (juga anggota grup — aktivitas solo di samping grup)
  const all = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active'));
  const pool = (unit ? debuted : solo ? all : free).filter((i) => (gender === 'mixed' || i.gender === gender) && !survivalBusy(s, i)).sort((a, b) => idolLevel(b) - idolLevel(a));
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [fandom, setFandom] = useState('');
  const [colors, setColors] = useState<string[]>([COLORS[0]!]);
  const [concept, setConcept] = useState<Concept>('Fresh');
  const [logo, setLogo] = useState(0);
  const [ls, setLs] = useState<(typeof LS)[number]>('star');
  const toggleColor = (c: string) => setColors((cs) => (cs.includes(c) ? (cs.length > 1 ? cs.filter((x) => x !== c) : cs) : [...cs, c].slice(-2)));
  return (
    <Card>
      <h2 className="mb-2 text-xl font-bold text-gold">{t('grp.create')}</h2>
      <div className="mb-2 grid grid-cols-3 gap-1" role="radiogroup" aria-label={t('grp.mode')}>
        {(['group', 'solo', 'unit'] as const).filter((m) => m !== 'unit' || hasUnlock(s, 'unit')).map((m) => (
          <button key={m} role="radio" aria-checked={mode === m} data-testid={`grp-mode-${m}`} className={`px-btn ${mode === m ? '' : 'secondary'}`} onClick={() => { setMode(m); setPicked([]); }}>
            <PxIcon name={m === 'solo' ? 'user' : m === 'unit' ? 'collab' : 'fans'} /> {t(`grp.mode.${m}`)}
          </button>
        ))}
      </div>
      <div className="mb-2 grid grid-cols-3 gap-1" role="radiogroup" aria-label={t('grp.gender')}>
        {(['female', 'male', 'mixed'] as const).filter((g) => g !== 'mixed' || !solo).map((g) => (
          <button key={g} role="radio" aria-checked={gender === g} data-testid={`grp-gender-${g}`} className={`px-btn ${gender === g ? '' : 'secondary'}`} style={gender === g && g === 'male' ? { background: '#4FA3FF' } : gender === g && g === 'mixed' ? { background: '#B39DDB' } : undefined} onClick={() => { setGender(g); setPicked([]); }}>
            {t(`grp.gender.${g}`)}
          </button>
        ))}
      </div>
      {mode === 'group' && (
        <div className="mb-2 grid grid-cols-2 gap-1" role="radiogroup" aria-label={t('grp.style')}>
          {(['idol', 'band'] as const).map((k) => (
            <button key={k} role="radio" aria-checked={style === k} data-testid={`grp-style-${k}`} className={`px-btn ${style === k ? 'gold' : 'secondary'}`} onClick={() => setStyle(k)}>
              <PxIcon name={k === 'band' ? 'music' : 'mic'} /> {t(`grp.style.${k}`)}
            </button>
          ))}
        </div>
      )}
      <div className="mb-1 grid grid-cols-2 gap-1 sm:grid-cols-4" role="radiogroup" aria-label={t('grp.focus')}>
        {GROUP_FOCUS.map((k) => (
          <button key={k} role="radio" aria-checked={focus === k} data-testid={`grp-focus-${k}`} className={`px-btn ${focus === k ? 'gold' : 'secondary'}`} onClick={() => setFocus(k)}>{t(`grp.focus.${k}`)}</button>
        ))}
      </div>
      <p className="mb-2 text-sm text-lilac">{t('grp.focusInfo')}</p>
      {mode === 'group' && style === 'band' && <p className="mb-2 text-sm text-lilac">{t('grp.bandInfo')}</p>}
      {solo && <p className="mb-2 text-sm text-lilac">{t('grp.soloInfo')}</p>}
      {busy.some((i) => i.gender === gender) && <p className="mb-2 text-sm text-gold" data-testid="grp-busy">{t('grp.survivalBusy', { names: busy.filter((i) => i.gender === gender).map((i) => i.stage_name).join(', ') })}</p>}
      <div className="mb-3 flex flex-wrap gap-2">
        {pool.map((i) => (
          <button key={i.id} className={`flex items-center gap-2 border-4 p-1 ${picked.includes(i.id) ? 'border-pink bg-violet' : 'border-night bg-night/60'}`} onClick={() => setPicked((p) => (p.includes(i.id) ? p.filter((x) => x !== i.id) : solo ? [i.id] : [...p, i.id].slice(0, 13)))} aria-pressed={picked.includes(i.id)}>
            <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
            <span className="flex flex-col items-start leading-tight">
              <span>{i.stage_name}</span>
              <span className="flex items-center gap-1 text-xs text-lilac" data-testid="grp-level">Lv {idolLevel(i)} <RankBadge rank={skillRank(i)} small /> {i.status === 'trainee' ? t('grp.trainee') : ''}</span>
              {style === 'band' && mode === 'group' && <span className="text-xs text-gold">🎸 {t(`stat.${bestInst(i)}`)} {Math.round(i.stats[bestInst(i)] ?? 0)}</span>}
            </span>
          </button>
        ))}
        {!pool.length && <p className="text-lilac">{t('tut.recruit')}</p>}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1">{t('grp.name')}<input className="px-input" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="flex flex-col gap-1">{t('grp.fandom')}<input className="px-input" maxLength={24} value={fandom} onChange={(e) => setFandom(e.target.value)} placeholder={name ? `${name}ies` : ''} /></label>
        <label className="flex flex-col gap-1">{t('grp.concept')}
          <select className="px-input" value={concept} onChange={(e) => setConcept(e.target.value as Concept)}>{CONCEPTS.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <div>
          <div className="mb-1">{t('grp.colors')}</div>
          <div className="flex flex-wrap gap-1">
            {COLORS.map((c) => <button key={c} className={`h-11 w-11 border-4 ${colors.includes(c) ? 'border-snow' : 'border-night'}`} style={{ background: c }} onClick={() => toggleColor(c)} aria-label={c} aria-pressed={colors.includes(c)} />)}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-4">
        <div>
          <div className="mb-1">{t('grp.logo')}</div>
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: LOGO_STYLES }, (_, k) => k).map((k) => (
              <button key={k} className={`border-4 ${logo === k ? 'border-pink' : 'border-night'}`} onClick={() => setLogo(k)} aria-pressed={logo === k}>
                <Logo name={name || 'LOGO'} color={colors[0]!} style={k} scale={1} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1">{t('grp.lightstick')}</div>
          <div className="flex flex-wrap gap-1">
            {LS.map((k) => (
              <button key={k} className={`border-4 ${ls === k ? 'border-pink' : 'border-night'}`} onClick={() => setLs(k)} aria-label={t(`ls.${k}`)} aria-pressed={ls === k}>
                <Lightstick shape={k} color={colors[colors.length - 1]!} scale={1} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Logo name={name || 'LOGO'} color={colors[0]!} style={logo} scale={3} />
        <Lightstick shape={ls} color={colors[colors.length - 1]!} scale={3} />
        <button
          className="px-btn ml-auto"
          disabled={!picked.length || !name.trim()}
          onClick={async () => {
            if (await dispatch({ type: 'create_group', name, member_ids: picked, fandom_name: fandom || `${name}ies`, colors, concept, logo_style: logo, lightstick: ls, unit, solo, band: mode === 'group' && style === 'band', focus })) {
              setPicked([]);
              setName('');
            }
          }}
        >
          {solo ? t('grp.formSolo') : t('grp.form', { n: picked.length })}
        </button>
      </div>
    </Card>
  );
}

/** Pilih trainee/artis untuk diumumkan sebagai member baru grup yang sudah debut. */
function AddMemberModal({ g, onClose }: { g: Group; onClose: () => void }) {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const gt = groupType(s, g);
  const list = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active') && !g.member_ids.includes(i.id) && !survivalBusy(s, i)
    && (gt === 'coed' || (gt === 'girl') === (i.gender === 'female')) && !i.group_ids.some((gid) => s.groups[gid]?.type === 'group' && s.groups[gid]?.status !== 'disbanded'));
  return (
    <Modal title={t('mem.title', { group: g.name })} onClose={onClose}>
      <p className="mb-2 text-lilac">{t('mem.info')}</p>
      {list.length ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {list.map((i) => (
            <li key={i.id}>
              <button className="px-panel flex w-full flex-col items-center p-2" data-testid="mem-pick" onClick={async () => { await dispatch({ type: 'add_member', group_id: g.id, idol_id: i.id }); onClose(); }}>
                <IdolSprite app={i.appearance} outfit={outfitSprite(i)} scale={2} />
                <b>{i.stage_name}</b>
                <span className="flex items-center gap-1 text-sm text-lilac">Lv {idolLevel(i)} <RankBadge rank={skillRank(i)} small /> {i.status === 'trainee' ? t('grp.trainee') : ''}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-lilac">{t('mem.none')}</p>}
    </Modal>
  );
}

function GroupCard({ g, focus }: { g: Group; focus: string[] | null }) {
  const { t, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const ms = members(s, g);
  const [edit, setEdit] = useState(false);
  const [adding, setAdding] = useState(false);
  const [pos, setPos] = useState<Record<string, Position[]>>(g.positions);
  const chem = chemistry(s, g);
  const isFocus = !focus || focus.includes(g.id);
  const managed = !isFocus && !!g.manager_id;
  return (
    <Card className={isFocus || managed ? '' : 'opacity-70'}>
      {focus && (
        <div className="mb-2 flex flex-wrap items-center gap-2" data-testid="focus-row">
          {isFocus ? (
            <Tag tone="gold">★ {t('focus.on')}</Tag>
          ) : (
            <>
              <Tag tone={managed ? 'mint' : undefined}>{t(managed ? 'mgr.managed' : 'focus.off')}</Tag>
              {focus.map((fid) => (
                <button key={fid} className="px-btn secondary" data-testid="focus-swap" onClick={() => dispatch({ type: 'set_focus_groups', group_ids: [...focus.filter((x) => x !== fid), g.id] })}>
                  ★ {t('focus.swap', { name: s.groups[fid]?.name ?? '' })}
                </button>
              ))}
            </>
          )}
        </div>
      )}
      {g.era && <EraBand era={g.era}>{t('era.now')}</EraBand>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={2} />
        <GroupStick g={g} scale={2} />
        <div className="flex-1">
          <div className="flex flex-wrap gap-1">
            <Tag tone={g.status === 'active' ? 'mint' : 'gold'}>{t(`grp.status.${g.status}`)}</Tag>
            <Tag tone={groupType(s, g) === 'boy' ? 'sky' : groupType(s, g) === 'girl' ? 'pink' : 'gold'}>{t(`gtype.${groupType(s, g)}`)}</Tag>
            {g.style === 'band' && <Tag tone="gold">🎸 {t('grp.style.band')}</Tag>}
            {g.fans.focus && <Tag tone="pink">🌏 {t(`grp.focus.${g.fans.focus}`)}</Tag>}
            <Tag>{g.identity_concept}</Tag>
            <Tag tone="pink">{g.fandom_name}</Tag>
            <Tag tone="sky">{t('hud.fans')} {num(groupFans(g))}</Tag>
            <Tag tone="gold">🏆 {g.trophies}</Tag>
            <Tag tone="mint">{t('rep.group')} {groupReputation(s, g)}</Tag>
            <ArtistGradeBadge s={s} g={g} />
          </div>
          <div className="mt-1 text-xs text-lilac">{t('grade.hint', { score: artistGradeInfo(s, g).score, pop: artistGradeInfo(s, g).pop, works: artistGradeInfo(s, g).works })}</div>
          <div className="mt-1 flex flex-wrap gap-1 text-sm">
            {([['collab', t('grp.chemistry'), `${chem >= 0 ? '+' : ''}${chem.toFixed(1)}`], ['heart', t('fan.core'), num(g.fans.core)], ['fans', t('fan.casual'), num(g.fans.casual)], ['sns', 'Buzz', String(Math.round(g.buzz))]] as const).map(([ic, label, v]) => (
              <span key={label} className="flex items-center gap-1 border border-violet bg-night/70 px-1.5 py-0.5" title={label}><PxIcon name={ic} /> <span className="text-lilac">{label}</span> <b>{v}</b></span>
            ))}
          </div>
        </div>
      </div>
      <ManagerRow s={s} g={g} />
      {s.project_renewal?.group_id === g.id && (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-4 border-gold bg-night/70 p-2" data-testid="renew-reminder">
          <PxIcon name="contract" />
          <span className="min-w-0 flex-1 text-sm">{t('rnw.reminder', { n: Math.max(0, (g.contract_end_week ?? s.week) - s.week) })}</span>
          <button className="px-btn gold" onClick={() => dispatch({ type: 'renewal_snooze', on: false })}>{t('rnw.open')}</button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        {ms.map((m) => (
          <div key={m.id} className="flex flex-col items-center gap-1 bg-night/60 p-2">
            <IdolSprite app={m.appearance} outfit={outfitSprite(m)} scale={2} />
            <b>{m.stage_name}</b>
            {edit ? (
              <select multiple className="px-input h-28 text-sm" value={pos[m.id] ?? []} onChange={(e) => setPos({ ...pos, [m.id]: [...e.target.selectedOptions].map((o) => o.value as Position) })} aria-label={m.stage_name}>
                {POSITIONS.map((p) => <option key={p} value={p}>{t(`pos.${p}`)}</option>)}
              </select>
            ) : (
              <div className="flex max-w-32 flex-wrap justify-center gap-1">{(g.positions[m.id] ?? []).map((p) => <Tag key={p} tone="mint">{t(`pos.${p}`)}</Tag>)}</div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {edit ? (
          <button className="px-btn" onClick={async () => { await dispatch({ type: 'set_positions', group_id: g.id, positions: pos }); setEdit(false); }}>{t('common.save')}</button>
        ) : (
          <button className="px-btn secondary" onClick={() => { setPos(g.positions); setEdit(true); }}>{t('grp.positions')}</button>
        )}
        {(g.status === 'active' || g.status === 'hiatus') && g.type === 'group' && g.member_ids.length < 13 && <button className="px-btn" data-testid="mem-add" onClick={() => setAdding(true)}><PxIcon name="fans" /> {t('mem.add')}</button>}
        {adding && <AddMemberModal g={g} onClose={() => setAdding(false)} />}
        {(g.status === 'active' || g.status === 'hiatus') && g.type !== 'project' && <HiatusButton s={s} kind="group" id={g.id} />}
        <GroupExit s={s} g={g} />
        {g.status === 'predebut' &&
          (['cover', 'reality', 'showcase'] as const).map((k) => (
            <button key={k} className="px-btn secondary" disabled={!!g.predebut?.weeks_left} onClick={() => dispatch({ type: 'start_predebut', group_id: g.id, kind: k })}>{t(`predebut.${k}`)}</button>
          ))}
      </div>
      {g.predebut && g.predebut.weeks_left > 0 && <p className="mt-1 text-gold">{t(`predebut.${g.predebut.kind}`)} · {t('common.weeks', { n: g.predebut.weeks_left })}</p>}
      {g.status === 'predebut' && <p className="mt-1 text-sm text-lilac">{t('grp.debutHint', { level: unlockLevel('debut') })}</p>}
      <details className="mt-2" data-testid="group-works">
        <summary className="cursor-pointer text-lilac">{t('work.log')} ({groupWorks(s, g.id).length})</summary>
        <div className="mt-1"><WorkLog s={s} list={groupWorks(s, g.id)} noTitle /></div>
      </details>
      {ms.length > 1 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-lilac">{t('grp.relations')}</summary>
          <div className="mt-1 overflow-x-auto">
            <table className="text-sm">
              <tbody>
                {ms.map((a) => (
                  <tr key={a.id}>
                    <th className="pr-2 text-left">{a.stage_name}</th>
                    {ms.map((b) => {
                      const r = a.id === b.id ? null : relation(g, a.id, b.id);
                      return <td key={b.id} className={`px-1 text-center ${r === null ? '' : r > 30 ? 'text-mint' : r < -40 ? 'text-ruby' : ''}`}>{r === null ? '·' : Math.round(r)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </Card>
  );
}

export default function GroupsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const groups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status !== 'disbanded');
  const focus = groups.length > FOCUS_MAX ? focusGroupIds(s) : null;
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="fans">{t('nav.groups')}</PageTitle>
      {focus && (
        <div className="flex items-start gap-2 border-4 border-gold bg-night/70 p-2 text-sm" data-testid="focus-info">
          <PxIcon name="star" /> <span>{t('focus.info', { max: FOCUS_MAX })}</span>
        </div>
      )}
      {(s.manager_proposals ?? []).length > 0 && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('mgr.inbox')}</h2>
          <ManagerProposals s={s} />
        </Card>
      )}
      {[...groups].sort((a, b) => Number(!!focus && !focus.includes(a.id)) - Number(!!focus && !focus.includes(b.id))).map((g) => <GroupCard key={g.id} g={g} focus={focus} />)}
      <CreateGroup />
    </div>
  );
}
