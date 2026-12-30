'use client';
import { productionStaff } from '@/data/catalog';
import { isFocusGroup } from '@/engine/focus';
import Link from 'next/link';
import { demoGrade } from '@/engine/demos';
import { conceptStyle, FLAVOR_BG, inkOn } from '@/ui/game/conceptStyle';
import { bestLook, canLook, isAdult, lookBonus, lookFit, stylePoints } from '@/engine/atelier';
import { FLAVORS } from '@/sprites/atelier';
import { outfitFits, outfitLine } from '@/engine/style';
import { groupType } from '@/engine/group';
import { TrendCard } from '@/ui/game/TrendCard';
import { ReleaseResults } from '@/ui/game/ReleaseResults';
import { useMemo, useState } from 'react';
import { CONCEPTS, GENRES, type Genre, RELEASE_FOCUS, RELEASE_MARKETS, type Concept, type GameState, type Group, type Production, type Release, type ReleaseFocus, type ReleaseFormat, type ReleaseMarket, type GroupFocus } from '@/engine';
import { unlockLevel } from '@/engine/levels';
import { REVEAL_IDS, REVEALS, revealCost } from '@/engine/reactions';
import { choreographerById, lookOf, ourCreators, staffFits, COMBO_LABELS, comboFit, comboLabel, REARRANGE_COST, PRE_RELEASE_COST, PRE_RELEASE_FORMATS, PRE_OPT_IDS, PRE_OPTS, type Prerelease, MARKET_LANG, marketAllowed, availableThemes, costMult, demoOptions, featOptions, memberStyleScore, songNeeds, formatAllowed, gapOk, randomTitle, stageCost, takenTitles, productionWeeks, stageWeeks, themeFit, type StageDecision } from '@/engine/comeback';
import { balance, makeRng } from '@/engine/core';

const FOCUS_ICON: Record<ReleaseFocus, string> = { balanced: 'star', sales: 'disc', mv: 'film', chart: 'chart' };
import { defaultLines, members } from '@/engine/group';
import { topTrends, trendMatch } from '@/engine/market';
import { outfitSprite, owns } from '@/engine/style';
import { outfits } from '@/data/catalog';
import { useGame } from '@/game/store';
import { Card, Overlay, PageTitle, Portrait, Tag, useGameT, PxIcon } from '@/ui/game/kit';
import { AlbumCover, Photocard } from '@/ui/game/assets';
import { PerformanceView } from '@/ui/game/PerformanceView';
import { stageEra, type Backdrop } from '@/scenes/performance';
import { BrandLinks } from '@/ui/game/hub';
import type { AnimationId } from '@/sprites/body/anchors';
import { composeCharacter } from '@/sprites/character';
import { SpriteCanvas } from '@/ui/SpriteCanvas';

const FORMATS: ReleaseFormat[] = (['digital_single', 'single', 'mini', 'full', 'repackage', 'japanese'] as ReleaseFormat[]).sort((a, b) => costMult(a) - costMult(b));

function perfMembers(s: GameState, g: Group) {
  return members(s, g).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m) }));
}

export function WhyPanel({ r }: { r: Release }) {
  const { t } = useGameT();
  const sc = r.score;
  const rows: [string, number, number][] = [
    ['score.song', sc.song, 0.25], ['score.perform', sc.perform, 0.2], ['score.visual', sc.visual, 0.15],
    ['score.trend', sc.trend, 0.15], ['score.fandom', sc.fandom, 0.15], ['score.buzz', sc.buzz, 0.1],
  ];
  return (
    <div className="grid gap-1">
      {rows.map(([k, v, w]) => (
        <div key={k} className="grid grid-cols-[7rem_1fr_6rem] items-center gap-2 text-sm">
          <span>{t(k)} ×{w}</span>
          <div className="h-3 bg-night"><div className="h-full bg-pink" style={{ width: `${v}%` }} /></div>
          <span className="text-right tabular-nums">{v.toFixed(1)} → +{(v * w).toFixed(1)}</span>
        </div>
      ))}
      <div className="grid grid-cols-[7rem_1fr_6rem] gap-2 text-sm text-ruby"><span>{t('score.competition')}</span><span /><span className="text-right">−{sc.competition.toFixed(1)}</span></div>
      <div className="text-xl font-bold text-gold">{t('score.total')}: {sc.total.toFixed(1)} · {sc.grade}</div>
      <ul className="flex flex-col gap-1 text-sm">
        {sc.notes.map((n, i) => <li key={i} className="flex items-start gap-1.5 border-l-4 border-violet bg-night/50 px-2 py-0.5"><PxIcon name="info" /> {t(n.key, typeof n.vars?.pos === 'string' ? { ...n.vars, pos: t(`pos.${n.vars.pos}`) } : typeof n.vars?.style === 'string' ? { ...n.vars, style: t(`look.${n.vars.style}`) } : n.vars)}</li>)}
      </ul>
    </div>
  );
}

function StageScene({ s, g, p }: { s: GameState; g: Group; p: Production }) {
  const ms = perfMembers(s, g);
  const lead = Object.entries(p.line_distribution ?? {}).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const map: Record<number, { backdrop: Backdrop; anim: AnimationId }> = {
    1: { backdrop: 'studio', anim: 'idle' },
    2: { backdrop: `mv:${p.concept ?? g.identity_concept}`, anim: 'wave' },
    3: { backdrop: 'studio', anim: 'sing' },
    4: { backdrop: 'dance', anim: `dance-${p.choreo_difficulty ?? 2}` as AnimationId },
    5: { backdrop: `mv:${p.concept ?? g.identity_concept}`, anim: 'idle' },
    6: { backdrop: `mv:${p.concept ?? g.identity_concept}`, anim: `dance-${p.choreo_difficulty ?? 2}` as AnimationId },
    7: { backdrop: 'variety', anim: 'wave' },
  };
  const sc = map[p.stage] ?? map[1]!;
  return <PerformanceView options={{ ...sc, members: ms, ...stageEra(g), lines: p.stage >= 3 ? lead.slice(0, 4) : undefined, closeups: p.stage === 6 }} className="aspect-video max-h-[42dvh] w-full" />;
}

const COMBO_SIGN = ['✗✗', '✗', '–', '✓', '✓✓'];
const COMBO_COLOR = ['#E0475B', '#FF8C42', '#B39DDB', '#5ED6A0', '#FFC857'];

/** Meter 5 tingkat perpaduan konsep × genre. */
function ComboMeter({ v }: { v: number }) {
  const { t } = useGameT();
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-5 gap-0.5" aria-hidden>
        {COMBO_LABELS.map((l, k) => <span key={l} className="h-3" style={{ background: k <= v + 2 ? COMBO_COLOR[v + 2] : '#2E2244' }} />)}
      </div>
      <b style={{ color: COMBO_COLOR[v + 2] }}>{t('combo.label')}: {t(`combo.${comboLabel(v)}`)}</b>
    </div>
  );
}

/** Pop-up penilaian perpaduan konsep × genre (buruk → sangat bagus). */
function ComboPopup({ v, concept, genre, onClose }: { v: number; concept: string; genre: string; onClose: () => void }) {
  const { t } = useGameT();
  const key = comboLabel(v);
  return (
    <Overlay label={t('combo.title')} onClick={onClose} testid="combo-popup">
      <div className="px-panel flex w-full max-w-sm flex-col items-center gap-2 p-4 text-center" style={{ borderColor: COMBO_COLOR[v + 2], animation: 'px-pop .35s both' }} onClick={(e) => e.stopPropagation()}>
        <span className="text-sm text-lilac">{t('combo.title')}</span>
        <div className="flex items-center gap-2 text-lg font-bold"><span>{concept}</span><span className="text-gold">×</span><span>{genre}</span></div>
        <div className="text-5xl" aria-hidden>{['💀', '😕', '😐', '😊', '🤩'][v + 2]}</div>
        <b className="text-3xl" style={{ color: COMBO_COLOR[v + 2], textShadow: '2px 2px 0 #1b1429' }}>{t(`combo.${key}`).toUpperCase()}</b>
        <ComboMeter v={v} />
        <p className="text-sm">{t(`combo.${key}.d`)}</p>
        <button className="px-btn" onClick={onClose} data-testid="combo-ok">OK</button>
      </div>
    </Overlay>
  );
}

const POP_TONE = ['#8a8a9a', '#5ed6a0', '#4fa3ff', '#a06cff', '#ffc857'];
/** Kartu pilihan staf produksi (koreografer / sutradara MV): popularitas, kualitas, honor, kecocokan konsep. */
function StaffCard({ name, pop, quality, fee, fit, sel, disabled, onClick, money, t, styles }: { name: string; pop: number; quality: number | null; fee: number; fit: boolean; sel: boolean; disabled?: boolean; onClick: () => void; money: (n: number) => string; t: (k: string, v?: Record<string, string | number>) => string; styles?: string[] }) {
  return (
    <button className={`flex min-h-11 flex-col items-start gap-0.5 border-4 p-1 text-left text-sm ${sel ? 'border-gold bg-violet' : 'border-night bg-night/70'} ${disabled ? 'opacity-50' : ''}`} onClick={onClick} disabled={disabled} aria-pressed={sel} title={styles?.join(', ')}>
      <b className="w-full truncate">{name}</b>
      {pop >= 0 && <span className="px-1 text-xs font-bold text-[#1b1429]" style={{ background: POP_TONE[pop] }}>{t(`staff.pop.${pop}`)}</span>}
      {quality !== null && <span className="flex w-full items-center gap-1 text-xs"><span className="h-2 flex-1 bg-night"><span className="block h-2 bg-pink" style={{ width: `${quality}%` }} /></span>{quality}</span>}
      <span className="text-xs text-lilac">{fee ? money(fee) : t('prod.free')}</span>
      {fit && <span className="bg-mint px-1 text-xs font-bold text-[#1b1429]">★ {t('staff.fit')}</span>}
    </button>
  );
}

function StageDecide({ s, g, p, onCombo }: { s: GameState; g: Group; p: Production; onCombo: (c: { v: number; concept: string; genre: string }) => void }) {
  const { t, money, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const a = s.agencies[s.player_agency_id]!;
  const decide = (decision: StageDecision) => dispatch({ type: 'decide_stage', production_id: p.id, decision: decision as unknown as Record<string, unknown> });
  const trends = topTrends(s);
  const [concept, setConcept] = useState<Concept>(p.concept ?? trends.concepts[0] ?? g.identity_concept);
  const themes = availableThemes(s);
  const [theme, setTheme] = useState(themes.sort((x, y) => themeFit(concept, y) - themeFit(concept, x))[0]!);
  const [genre, setGenre] = useState<Genre | undefined>(p.demo?.genre);
  const [feat, setFeat] = useState<string | null>(null);
  const [lines, setLines] = useState<Record<string, number>>(() => defaultLines(s, g));
  const [diff, setDiff] = useState(2);
  const [stylist, setStylist] = useState(1);
  const [versions, setVersions] = useState(2);
  const [outfitId, setOutfitId] = useState<string>('');
  const [memberFits, setMemberFits] = useState<Record<string, string>>(() => Object.fromEntries(g.member_ids.map((id) => [id, s.idols[id]?.custom_stage && s.idols[id]?.custom_outfit ? '' : s.idols[id]?.style_slots?.stage ?? s.idols[id]?.equipped_outfit_id ?? '']).filter(([, o]) => o)));
  const [look, setLook] = useState<number | null>(null);
  const [loc, setLoc] = useState('studio');
  const [choreo, setChoreo] = useState('');
  const [dirId, setDirId] = useState(productionStaff().directors[2]!.id);
  const [pre, setPre] = useState<Prerelease>({ teaser: true });
  const [rev, setRev] = useState<string[]>(['concept_photo']);
  const total = Object.values(lines).reduce((x, y) => x + y, 0);
  const cost = (d: StageDecision) => money(stageCost(s, p, d));
  switch (p.stage) {
    case 1: {
      // demo koleksi (dibeli di Pasar demo) ditampilkan paling atas
      const demos = [...demoOptions(s, p)].sort((a, b) => Number(!!b.library) - Number(!!a.library) || a.price - b.price);
      return (
        <div className="grid gap-2 md:grid-cols-2">
          <Link href="/game/demos" className="px-btn secondary md:col-span-2"><PxIcon name="music" /> {t('demo.openMarket', { n: (s.demo_library ?? []).length })}</Link>
          {demos.map((d) => (
            <button key={d.id} className={`px-btn secondary text-left ${d.library ? 'outline outline-4 outline-gold' : ''}`} disabled={a.money < d.price} onClick={() => decide({ stage: 1, demo_id: d.id })} data-testid={d.library ? 'demo-lib-pick' : undefined}>
              <div>{d.library ? <span className="mr-1 bg-gold px-1 text-xs text-[#1b1429]">{t('demo.fromLib')} · {demoGrade(d)}</span> : null}{d.composer} · {d.genre}</div>
              <div className="text-sm font-normal">{t('prod.quality')} {d.quality} · {t('prod.hook')} {d.hook} · {d.price ? money(d.price) : t('common.free')}</div>
              <div className="text-sm font-normal text-lilac">{t('prod.trendFit')}: {trendMatch(s, concept, d.genre) > 0.3 ? '▲' : trendMatch(s, concept, d.genre) < 0 ? '▼' : '–'}{d.member_id ? ` · ${t('prod.selfMade')}` : ''}</div>
            </button>
          ))}
        </div>
      );
    }
    case 2: {
      const fit = themeFit(concept, theme);
      return (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-1 md:col-span-2">
            <span>{t('grp.concept')}</span>
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-5" role="radiogroup" aria-label={t('grp.concept')}>
              {CONCEPTS.map((c) => {
                const st = conceptStyle(c);
                const on = concept === c;
                const hot = trends.concepts.indexOf(c);
                return (
                  <button key={c} role="radio" aria-checked={on} className={`relative flex min-h-12 flex-col items-center justify-center border-2 text-xs leading-tight ${on ? 'border-gold' : 'border-violet'}`} style={{ background: on ? st.color : `color-mix(in srgb, ${st.color} 28%, #1b1429)`, color: on ? inkOn(st.color) : undefined }} onClick={() => setConcept(c)}>
                    <PxIcon name={st.icon} /> {c}
                    {hot >= 0 && <span className="absolute top-0 right-0.5" title={t('trend.title')}>{hot === 0 ? '🔥' : '↑'}</span>}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex flex-col gap-1">{t('prod.theme')}
            <select className="px-input" value={theme} onChange={(e) => setTheme(e.target.value)}>{themes.map((th) => <option key={th} value={th}>{t(`theme.${th}`)} ({themeFit(concept, th) >= 0 ? '+' : ''}{themeFit(concept, th)})</option>)}</select>
          </label>
          <p className={`md:col-span-2 ${fit < 0 ? 'text-ruby' : 'text-mint'}`}>{fit <= -2 ? t('why.themeBad') : `${t('prod.fit')}: ${fit >= 0 ? '+' : ''}${fit}`} · {t('prod.trends')}: {trends.concepts.join(', ')} / {trends.genres.join(', ')}{a.staff.ar ? '' : ` (${t('prod.noAR')})`}</p>
          {/* aransemen genre + meter perpaduan konsep × genre */}
          {p.demo && genre && (
            <div className="flex flex-col gap-2 border-4 border-violet bg-night/60 p-2 md:col-span-2" data-testid="combo-box">
              <label className="flex flex-col gap-1 text-sm">{t('combo.genre')}
                <select className="px-input" value={genre} onChange={(e) => setGenre(e.target.value as Genre)} data-testid="combo-genre">
                  {GENRES.map((x) => <option key={x} value={x}>{x}{x === p.demo!.genre ? ` · ${t('combo.original')}` : ''} ({COMBO_SIGN[comboFit(concept, x) + 2]})</option>)}
                </select>
              </label>
              {genre !== p.demo.genre && <p className="text-xs text-gold">{t('combo.rearrange', { cost: money(REARRANGE_COST) })}</p>}
              <ComboMeter v={comboFit(concept, genre)} />
            </div>
          )}
          <div className="flex flex-col gap-1 md:col-span-2" data-testid="reveal-box">
            <span>{t('rx.revealTitle')}</span>
            <div className="flex flex-wrap gap-x-4">
              {REVEAL_IDS.map((k) => (
                <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={rev.includes(k)} onChange={(e) => setRev(e.target.checked ? [...rev, k] : rev.filter((x) => x !== k))} />{t(`rx.rev.${k}`)} <span className="text-sm text-lilac">(+{REVEALS[k]} buzz · {money(revealCost([k]))})</span></label>
              ))}
            </div>
          </div>
          <button className="px-btn md:col-span-2" disabled={a.money < revealCost(rev)} onClick={async () => { const gg = genre ?? p.demo!.genre; if (await decide({ stage: 2, concept, theme, reveal: rev, genre: genre && genre !== p.demo?.genre ? genre : undefined })) onCombo({ v: comboFit(concept, gg), concept, genre: gg }); }}>{t('common.save')}</button>
        </div>
      );
    }
    case 3: {
      const ms = members(s, g);
      return (
        <div className="grid gap-2">
          {ms.map((m) => (
            <label key={m.id} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-2">
              <span>{m.stage_name}</span>
              <input type="range" min={0} max={100} value={lines[m.id] ?? 0} onChange={(e) => setLines({ ...lines, [m.id]: Number(e.target.value) })} aria-label={m.stage_name} />
              <span className="tabular-nums">{lines[m.id] ?? 0}%</span>
            </label>
          ))}
          <div className={total === 100 ? 'text-mint' : 'text-ruby'}>{t('prod.linesTotal', { n: total })}</div>
          <div className="mt-1 flex flex-col gap-1" data-testid="feat-picker">
            <b className="text-gold">{t('feat.title')}</b>
            <p className="text-xs text-lilac">{t('feat.info')}</p>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              <button aria-pressed={feat === null} onClick={() => setFeat(null)} className={`flex min-h-11 items-center gap-2 border-4 px-2 text-left ${feat === null ? 'border-gold bg-violet' : 'border-night bg-night/70'}`} data-testid="feat-none">
                <PxIcon name="cross" /> <b className="flex-1">{t('feat.none')}</b>
              </button>
              {featOptions(s, p).map((f) => {
                const fi = s.idols[f.idol_id]!;
                const fg = fi.group_ids.map((id) => s.groups[id]).find(Boolean);
                return (
                  <button key={f.idol_id} aria-pressed={feat === f.idol_id} onClick={() => setFeat(f.idol_id)} data-testid="feat-opt"
                    className={`flex items-center gap-2 border-4 p-1 text-left ${feat === f.idol_id ? 'border-gold bg-violet' : 'border-night bg-night/70'}`}>
                    <Portrait app={fi.appearance} outfit={outfitSprite(fi)} scale={1} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <b className="block truncate">{fi.stage_name}</b>
                      <span className="block truncate text-xs text-lilac">{fg?.name ?? t('res.solo')} · {f.own ? <b className="text-gold">{t('credit.ours')}</b> : s.agencies[fi.agency_id!]?.name}</span>
                      <span className="text-xs text-mint">{t('feat.pop', { n: num(f.pop) })} · {t('feat.bonus', { n: f.bonus })}</span>
                    </span>
                    <b className="text-sm text-gold">{money(f.fee)}</b>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex gap-2">
            <button className="px-btn secondary" onClick={() => setLines(defaultLines(s, g))}>{t('prod.default')}</button>
            <button className="px-btn secondary" onClick={() => setLines(Object.fromEntries(ms.map((m, k) => [m.id, k === ms.length - 1 ? 100 - Math.floor(100 / ms.length) * (ms.length - 1) : Math.floor(100 / ms.length)])))}>{t('prod.equal')}</button>
            <button className="px-btn ml-auto" disabled={total !== 100} onClick={() => decide({ stage: 3, lines, feat })} data-testid="stage3-save">{t('common.save')} · {cost({ stage: 3, lines, feat })}</button>
          </div>
        </div>
      );
    }
    case 4: {
      const chs = productionStaff().choreographers;
      return (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3, 4, 5].map((d) => <button key={d} className={`px-btn ${diff === d ? '' : 'secondary'}`} onClick={() => setDiff(d)}>{'★'.repeat(d)}<span className="block text-xs font-normal">{money(stageCost(s, p, { stage: 4, difficulty: d }))}</span></button>)}
            <span className="text-sm text-lilac">{t('prod.choreoHint')}</span>
            <span className="basis-full text-sm text-lilac">{t('prod.ownChoreo')}</span>
          </div>
          <div className="font-bold text-gold">{t('prod.choreographer')}</div>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3" data-testid="choreo-pick">
            <StaffCard name={t('prod.inhouse')} pop={-1} quality={null} fee={0} fit={false} sel={!choreo} onClick={() => setChoreo('')} money={money} t={t} />
            {ourCreators(s).map((i) => choreographerById(`idol:${i.id}`, s)!).sort((x, y) => y.quality - x.quality).slice(0, 6).map((c) => <StaffCard key={c.id} name={`🕺 ${c.name}`} pop={-1} quality={c.quality} fee={0} fit={false} sel={choreo === c.id} onClick={() => setChoreo(c.id)} money={money} t={t} />)}
            {chs.map((c) => <StaffCard key={c.id} name={c.name} pop={c.pop} quality={c.quality} fee={Math.round(c.fee * costMult(p.format))} fit={staffFits(c.styles, p.concept)} sel={choreo === c.id} disabled={a.money < stageCost(s, p, { stage: 4, difficulty: diff, choreographer: c.id })} onClick={() => setChoreo(c.id)} money={money} t={t} styles={c.styles} />)}
          </div>
          <button className="px-btn" onClick={() => decide({ stage: 4, difficulty: diff, choreographer: choreo || undefined })} data-testid="stage4-save">{t('common.save')} · {cost({ stage: 4, difficulty: diff, choreographer: choreo || undefined })}</button>
        </div>
      );
    }
    case 5: {
      const gt = groupType(s, g);
      // outfit panggung sesuai lini grup: girl group = feminin/unisex, boy group = maskulin/unisex, campuran = unisex
      const lineOk = (o: (typeof outfits extends () => (infer T)[] ? T : never)) => (gt === 'girl' ? outfitLine(o) !== 'boy' : gt === 'boy' ? outfitLine(o) !== 'girl' : outfitLine(o) === 'unisex');
      const stage = outfits().filter((o) => owns(s, o.id) && lineOk(o) && (o.usage === 'Stage' || o.usage === 'Music Video' || o.concept === (p.concept ?? '')));
      const con = p.concept ?? g.identity_concept;
      const chosen = Object.fromEntries(Object.entries(memberFits).filter(([, v]) => v));
      const wear = lookOf(chosen);
      const style = look ?? bestLook(s, g, con, wear);
      return (
        <div className="grid gap-3">
          <b className="text-gold">{t('look.title')}</b>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t('look.title')}>
            {FLAVORS.map((f, k) => {
              const ok = canLook(s, g, k);
              const v = lookBonus(s, g, con, k, wear);
              return (
                <button key={f} role="radio" aria-checked={style === k} disabled={!ok} onClick={() => setLook(k)} data-testid={`look-${f}`} className={`flex min-h-20 flex-col items-center justify-center rounded-lg px-1 py-2 text-white disabled:opacity-50 ${style === k ? 'outline outline-4 outline-gold' : ''}`} style={{ background: FLAVOR_BG[k] }}>
                  <b className="text-xl">{t(`look.${f}`)}</b>
                  <span className="text-sm">{ok ? t(`look.fit.${lookFit(con, k)}`) : t('look.adult')}</span>
                  {ok && <b className="text-sm">{t('look.bonus', { v: v > 0 ? `+${v}` : v })}</b>}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-lilac">{t('look.hint', { concept: con })} <Link href="/game/atelier" className="font-bold text-gold underline">{t('nav.atelier')}</Link></p>
          <div className="flex flex-wrap items-center gap-2">
            {[0, 1, 2, 3].map((k) => <button key={k} className={`px-btn ${stylist === k ? '' : 'secondary'}`} onClick={() => setStylist(k)}>{t(`prod.stylist.${k}`)}<span className="block text-xs font-normal">{cost({ stage: 5, stylist_tier: k, versions: 1 })}</span></button>)}
          </div>
          {p.format !== 'digital_single' && (
            <label className="flex items-center gap-2">{t('prod.versions')}
              <input className="px-input w-20" type="number" min={1} max={4} value={versions} onChange={(e) => setVersions(Math.max(1, Math.min(4, Number(e.target.value))))} />
            </label>
          )}
          {/* styling per anggota: pilih outfit tiap member, lihat pratinjau & nilai gaya */}
          <div className="flex flex-col gap-2" data-testid="member-styling">
            <div className="flex flex-wrap items-center gap-2">
              <b className="flex-1 text-gold">{t('sty5.title')}</b>
              <span className="text-sm">{t('sty5.avg')}: <b className="text-mint">{Math.round(members(s, g).reduce((n, m) => n + memberStyleScore(m, p.concept ?? g.identity_concept, memberFits[m.id] || undefined), 0) / Math.max(1, g.member_ids.length))}</b></span>
              <button className="px-btn secondary" data-testid="style-auto" onClick={() => setMemberFits(Object.fromEntries(members(s, g).map((m) => {
                const best = outfits().filter((o) => owns(s, o.id) && outfitFits(o, m)).sort((a, b) => memberStyleScore(m, p.concept ?? g.identity_concept, b.id) - memberStyleScore(m, p.concept ?? g.identity_concept, a.id))[0];
                return [m.id, best?.id ?? ''];
              }).filter(([, o]) => o)))}>✨ {t('sty5.auto')}</button>
            </div>
            <label className="flex flex-col gap-1 text-sm">{t('sty5.uniform')}
              <select className="px-input" value={outfitId} onChange={(e) => { setOutfitId(e.target.value); const o = outfits().find((x) => x.id === e.target.value); if (o) setMemberFits(Object.fromEntries(members(s, g).map((m) => [m.id, outfitFits(o, m) ? o.id : memberFits[m.id] ?? '']).filter(([, v]) => v))); }}>
                <option value="">{t('sty5.perMember')}</option>
                {stage.map((o) => <option key={o.id} value={o.id}>{o.name} (+{o.bonus.concept_points})</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {members(s, g).map((m) => {
                const mine = outfits().filter((o) => owns(s, o.id) && outfitFits(o, m)).sort((a, b) => memberStyleScore(m, p.concept ?? g.identity_concept, b.id) - memberStyleScore(m, p.concept ?? g.identity_concept, a.id));
                const cur = memberFits[m.id] || '';
                const sprite = wear(m);
                const pts = stylePoints(m.appearance, sprite, isAdult(m))[style]!;
                const sc = Math.round(memberStyleScore(m, p.concept ?? g.identity_concept, cur || undefined));
                return (
                  <div key={m.id} className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center">
                    <SpriteCanvas cacheKey={`st5|${m.id}|${JSON.stringify([sprite, m.appearance])}`} frames={() => [0, 1].map((f) => composeCharacter(m.appearance, sprite, 'idle', f))} fps={2} scale={3} />
                    <b className="text-sm">{m.stage_name}</b>
                    <span className={`px-1 text-xs font-bold text-[#1b1429] ${sc >= 70 ? 'bg-mint' : sc >= 45 ? 'bg-gold' : 'bg-ruby'}`}>{t('sty5.score', { n: sc })}</span>
                    <span className="rounded px-1.5 text-sm font-bold text-white" style={{ background: FLAVOR_BG[style] }}>{t(`look.${FLAVORS[style]}`)} {pts}/{balance.comeback.look.need}</span>
                    <select className="px-input w-full text-sm" value={cur} aria-label={m.stage_name} data-testid="member-outfit" onChange={(e) => setMemberFits({ ...memberFits, [m.id]: e.target.value })}>
                      <option value="">{t(m.custom_outfit ? 'look.custom' : 'sty5.none')}</option>
                      {mine.map((o) => <option key={o.id} value={o.id}>{o.concept === (p.concept ?? '') ? '★ ' : ''}{o.name} · {Math.round(memberStyleScore(m, p.concept ?? g.identity_concept, o.id))}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-lilac">{t('sty5.hint', { concept: p.concept ?? g.identity_concept })}</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <AlbumCover s={s} g={g} title={p.title} concept={p.concept ?? g.identity_concept} seed={p.started_week * 7 + 1} />
            {g.member_ids.slice(0, 3).map((id, k) => <Photocard key={id} s={s} idolId={id} color={g.official_colors[k % g.official_colors.length]!} seed={k + p.started_week} scale={2} />)}
          </div>
          <button className="px-btn" onClick={() => decide({ stage: 5, stylist_tier: stylist, versions, look: style, outfit_id: outfitId || undefined, outfits: chosen })}>{t('common.save')} · {cost({ stage: 5, stylist_tier: stylist, versions })}</button>
        </div>
      );
    }
    case 6: {
      const st = productionStaff();
      const dir = st.directors.find((x) => x.id === dirId) ?? st.directors[0]!;
      const d6 = { stage: 6 as const, tier: dir.tier, location: loc, director: dir.id };
      return (
        <div className="flex flex-col gap-2">
          <div className="font-bold text-gold">{t('prod.directorPick')}</div>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3" data-testid="director-pick">
            {st.directors.map((d) => <StaffCard key={d.id} name={d.name} pop={d.pop} quality={d.quality} fee={d.fee} fit={staffFits(d.styles, p.concept)} sel={dir.id === d.id} disabled={a.money < d.fee} onClick={() => setDirId(d.id)} money={money} t={t} styles={d.styles} />)}
          </div>
          <div className="font-bold text-gold">{t('prod.location')}</div>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-4" data-testid="set-pick">
            {st.sets.map((x) => {
              const fit = staffFits(x.fits, p.concept);
              return (
                <button key={x.id} className={`flex min-h-11 flex-col items-start border-4 p-1 text-left text-sm ${loc === x.id ? 'border-gold bg-violet' : 'border-night bg-night/70'}`} onClick={() => setLoc(x.id)} aria-pressed={loc === x.id}>
                  <b className="w-full truncate">{t(`prod.loc.${x.id}`)}</b>
                  <span className="text-xs text-lilac">{x.cost ? money(x.cost) : t('prod.free')} · +{x.bonus}</span>
                  {fit && <span className="bg-mint px-1 text-xs font-bold text-[#1b1429]">★ {t('staff.fit')}</span>}
                </button>
              );
            })}
          </div>
          <button className="px-btn" disabled={a.money < stageCost(s, p, d6)} onClick={() => decide(d6)} data-testid="stage6-save">{t('common.save')} · {cost(d6)}</button>
        </div>
      );
    }
    case 7:
      return (
        <div className="flex flex-wrap items-center gap-3">
          {PRE_OPT_IDS.map((k) => (
            <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={!!pre[k]} onChange={(e) => setPre({ ...pre, [k]: e.target.checked })} />{t(`prod.pre.${k}`)} <span className="text-sm text-lilac">(+{PRE_OPTS[k]} buzz · {money(stageCost(s, p, { stage: 7, [k]: true }))})</span></label>
          ))}
          <button className="px-btn ml-auto" onClick={() => decide({ stage: 7, ...pre })}>{t('common.save')} · {cost({ stage: 7, ...pre })}</button>
        </div>
      );
  }
  return null;
}

function ActiveProduction({ s, p }: { s: GameState; p: Production }) {
  const { t, money } = useGameT();
  const g = s.groups[p.group_id]!;
  const [combo, setCombo] = useState<{ v: number; concept: string; genre: string } | null>(null);
  const decided = (() => {
    switch (p.stage) {
      case 1: return !!p.demo;
      case 2: return !!p.concept;
      case 3: return !!p.line_distribution;
      case 4: return !!p.choreo_difficulty;
      case 5: return !!p.styling;
      case 6: return !!p.mv;
      case 7: return !!p.prerelease;
      default: return true;
    }
  })();
  // produksi yang ditangani manajer tampil ringkas (tanpa adegan) agar halaman tetap ringan
  const byManager = decided && !!p.managed && !!g.manager_id;
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {byManager && <Tag tone="mint">{t('mgr.managed')}</Tag>}
        <h2 className="flex-1 text-xl font-bold text-gold">“{p.title}” · {g.name} · {t(`format.${p.format}`)}</h2>
        <span className="text-sm text-lilac">{t('common.cost')}: {money(p.spent)}</span>
      </div>
      <ol className="mb-3 grid grid-cols-4 gap-1 text-xs sm:grid-cols-8">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((k) => (
          <li key={k} className={`p-1 text-center ${k < p.stage ? 'bg-mint text-night' : k === p.stage ? 'bg-pink text-night' : 'bg-night'}`}>{k}. {t(`stage.${k}`)}</li>
        ))}
      </ol>
      {p.stage < 8 && !byManager && <StageScene s={s} g={g} p={p} />}
      {p.stage < 8 && !byManager && <BrandLinks g={g} />}
      {p.stage < 8 && !byManager && <SongNeedsCard s={s} g={g} p={p} />}
      <div className="mt-3">
        {p.stage < 8 && (decided ? (
          <p className="text-mint">{t('prod.waiting', { weeks: Math.max(1, stageWeeks(p.format, p.stage) - p.weeks_in_stage) })}</p>
        ) : (
          <StageDecide s={s} g={g} p={p} onCombo={setCombo} />
        ))}
      </div>
      {combo && <ComboPopup v={combo.v} concept={combo.concept} genre={combo.genre} onClose={() => setCombo(null)} />}
    </Card>
  );
}

function StartProduction({ s }: { s: GameState }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const groups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && (g.status === 'active' || g.status === 'predebut') && isFocusGroup(s, g.id) && !Object.values(s.productions).some((p) => p.group_id === g.id && p.stage < 8));
  const [gid, setGid] = useState(groups[0]?.id ?? '');
  const g = s.groups[gid];
  const [format, setFormat] = useState<ReleaseFormat>('digital_single');
  const rng = useMemo(() => makeRng(s.week * 31 + s.counters.uid), [s.week, s.counters.uid]);
  const [title, setTitle] = useState(() => randomTitle(rng, { taken: takenTitles(s) }));
  const isAlbum = format === 'mini' || format === 'full' || format === 'repackage';
  const [seed, setSeed] = useState(1);
  const ideas = useMemo(() => {
    const r = makeRng(s.week * 131 + seed * 977 + (isAlbum ? 7 : 0));
    const taken = takenTitles(s);
    const out: string[] = [];
    for (let k = 0; out.length < 6 && k < 30; k++) {
      const x = randomTitle(r, { album: isAlbum, taken });
      if (!out.includes(x)) out.push(x);
    }
    return out;
  }, [s, seed, isAlbum]);
  const [focus, setFocus] = useState<ReleaseFocus>('balanced');
  const focusMarket = (x?: GroupFocus): ReleaseMarket => (x === 'JP' || x === 'GLOBAL' ? x : 'KR');
  const [market, setMarket] = useState<ReleaseMarket>(() => (g && !marketAllowed(s, g, focusMarket(g.fans.focus)) ? focusMarket(g.fans.focus) : 'KR'));
  const [preWeeks, setPreWeeks] = useState(0);
  const [preTitle, setPreTitle] = useState('');
  if (!groups.length) return <p className="text-lilac">{t('prod.noGroup')}</p>;
  return (
    <Card>
      <h2 className="mb-2 text-xl font-bold text-gold">{t('prod.new')}</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <select className="px-input" value={gid} onChange={(e) => { setGid(e.target.value); const ng = s.groups[e.target.value]; const fm = focusMarket(ng?.fans.focus); setMarket(ng && !marketAllowed(s, ng, fm) ? fm : 'KR'); }} aria-label={t('nav.groups')}>{groups.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select className="px-input" value={format} onChange={(e) => setFormat(e.target.value as ReleaseFormat)} aria-label="format">
          {FORMATS.map((f) => <option key={f} value={f} disabled={!g || !formatAllowed(s, g, f)}>{t(`format.${f}`)} ×{costMult(f)}{g && !gapOk(s, g, f) ? ` (${t('prod.gap')})` : ''}</option>)}
        </select>
        <div className="flex gap-2">
          <input className="px-input flex-1" maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} aria-label={t('prod.title')} />
          <button className="px-btn secondary" onClick={() => setTitle(randomTitle(makeRng(Date.now() & 0xffff), { album: isAlbum, taken: takenTitles(s) }))} aria-label="acak">🎲</button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1" data-testid="title-ideas">
        <span className="text-sm text-lilac">{t(isAlbum ? 'prod.albumIdeas' : 'prod.songIdeas')}:</span>
        {ideas.map((x) => (
          <button key={x} className={`min-h-11 border-4 px-2 text-sm ${title === x ? 'border-gold bg-violet' : 'border-night bg-night/70'}`} onClick={() => setTitle(x)}>{x}</button>
        ))}
        <button className="px-btn secondary" onClick={() => setSeed((n) => n + 1)} aria-label={t('prod.moreIdeas')}>↻ {t('prod.moreIdeas')}</button>
      </div>
      <h3 className="mt-3 font-bold text-gold">{t('focus.title')}</h3>
      <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t('focus.title')}>
        {RELEASE_FOCUS.map((f) => {
          const m = balance.release_focus[f];
          const pct = (x: number) => (x === 1 ? '±0' : `${x > 1 ? '+' : '−'}${Math.round(Math.abs(x - 1) * 100)}%`);
          return (
            <button key={f} role="radio" aria-checked={focus === f} data-testid={`focus-${f}`} onClick={() => setFocus(f)}
              className={`flex flex-col items-start gap-1 border-4 p-2 text-left ${focus === f ? 'border-gold bg-violet' : 'border-night bg-night/70'}`}>
              <span className="flex items-center gap-1 font-bold"><PxIcon name={FOCUS_ICON[f]} /> {t(`focus.${f}`)}</span>
              <span className="grid w-full grid-cols-3 gap-1 text-xs">
                {(['sales', 'streams', 'mv'] as const).map((k) => (
                  <span key={k} className={`px-0.5 text-center ${m[k] > 1 ? 'bg-mint text-[#1b1429]' : m[k] < 1 ? 'bg-ruby/60' : 'bg-night'}`}>{t(`focus.k.${k}`)}<br />{pct(m[k])}</span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-sm text-lilac">{t(`focus.${focus}.d`)}</p>
      {/* single pre-release beberapa minggu sebelum rilis penuh */}
      {PRE_RELEASE_FORMATS.includes(format) && (
        <div className="mt-3" data-testid="pre-release">
          <div className="mb-1 font-bold">{t('pre.title')}</div>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-4" role="radiogroup" aria-label={t('pre.title')}>
            {[0, 1, 2, 3].map((n) => (
              <button key={n} role="radio" aria-checked={preWeeks === n} className={`px-btn ${preWeeks === n ? '' : 'secondary'}`} onClick={() => setPreWeeks(n)} data-testid={`pre-${n}`}>
                {n === 0 ? t('pre.none') : t('pre.weeks', { n })}
              </button>
            ))}
          </div>
          {preWeeks > 0 && (
            <div className="mt-2 flex gap-2">
              <input className="px-input flex-1" maxLength={40} value={preTitle} placeholder={t('pre.titlePh')} onChange={(e) => setPreTitle(e.target.value)} aria-label={t('pre.songTitle')} data-testid="pre-title" />
              <button className="px-btn secondary" onClick={() => setPreTitle(randomTitle(makeRng(Date.now() & 0xffff), { taken: new Set([...takenTitles(s), title]) }))} aria-label="acak">🎲</button>
            </div>
          )}
          <p className="mt-1 text-xs text-lilac">{t('pre.info', { cost: money(PRE_RELEASE_COST) })}</p>
        </div>
      )}
      {/* pasar rilis / debut: Korea, Jepang, atau global */}
      <div className="mt-3">
        <div className="mb-1 font-bold">{g?.status === 'predebut' ? t('mkt.debutTitle') : t('mkt.title')}</div>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-3" role="radiogroup" aria-label={t('mkt.title')}>
          {RELEASE_MARKETS.map((m) => {
            const why = g ? marketAllowed(s, g, m) : 'err.invalid';
            const lang = MARKET_LANG[m];
            const avgLang = g && lang.stat ? Math.round(members(s, g).reduce((n, x) => n + x.stats[lang.stat!], 0) / Math.max(1, g.member_ids.length)) : 0;
            return (
              <button key={m} role="radio" aria-checked={market === m} disabled={!!why} onClick={() => setMarket(m)} data-testid={`market-${m}`}
                className={`flex flex-col items-start gap-0.5 border-4 p-2 text-left ${market === m ? 'border-gold bg-violet' : 'border-night bg-night/70'} ${why ? 'opacity-55' : ''}`}>
                <span className="flex items-center gap-1 font-bold"><PxIcon name={m === 'GLOBAL' ? 'plane' : m === 'JP' ? 'star' : 'home'} /> {t(`mkt.${m}`)}</span>
                <span className="text-xs text-lilac">{t(`mkt.${m}.d`)}</span>
                {lang.stat && <span className={`text-xs ${avgLang >= lang.min ? 'text-mint' : 'text-ruby'}`}>{t(`stat.${lang.stat}`)} {avgLang}/{lang.min}</span>}
                {why === 'err.marketLocked' && <span className="text-xs text-gold">{t('common.locked', { level: unlockLevel(lang.unlock!) })}</span>}
                {g && m === 'JP' && !g.jp_debut_week && !why && <span className="text-xs text-gold">★ {t('mkt.firstJp')}</span>}
                {g && m === 'GLOBAL' && !g.global_debut_week && !why && <span className="text-xs text-gold">★ {t('mkt.firstGlobal')}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-sm text-lilac">{t('prod.estimate', { min: money(60_000_000 * costMult(format)), max: money(150_000_000 * costMult(format)) })}</p>
      <button className="px-btn mt-2" disabled={!g || !formatAllowed(s, g, format)} onClick={() => dispatch({ type: 'start_production', group_id: gid, format, title, focus, market: format === 'japanese' ? 'JP' : market, pre_weeks: PRE_RELEASE_FORMATS.includes(format) ? preWeeks : 0, pre_title: preTitle })}>{g?.status === 'predebut' ? t('prod.startDebut') : t('prod.start')}</button>
    </Card>
  );
}

export default function ProductionPage() {
  const { t, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const prods = Object.values(s.productions).filter((p) => s.groups[p.group_id]?.agency_id === s.player_agency_id && p.stage < 8);
  const releases = Object.values(s.releases).filter((r) => r.agency_id === s.player_agency_id).sort((a, b) => b.release_week - a.release_week);
  const [open, setOpen] = useState<string | null>(releases[0]?.id ?? null);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="album">{t('nav.production')}</PageTitle>
      <TrendCard s={s} />
      {prods.map((p) => <ActiveProduction key={p.id} s={s} p={p} />)}
      <StartProduction s={s} />
      {releases.length > 0 && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('prod.discography')}</h2>
          <div className="flex flex-col gap-2">
            {releases.map((r) => {
              const g = s.groups[r.group_id]!;
              return (
                <div key={r.id} className="bg-night/60 p-2">
                  <button className="flex w-full flex-wrap items-center gap-3 text-left" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
                    <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={1} />
                    <div className="flex-1">
                      <b className="text-pink">{r.title}</b> · {g.name} · {t(`format.${r.format}`)}
                      <div className="text-sm text-lilac">{r.concept} · {t(`theme.${r.theme}`)} · {r.genre} · #{r.peak.melodyon ?? '-'} · {num(r.physical_total)} album · 🏆 {r.wins}</div>
                    </div>
                    <Tag tone="gold">{r.score.grade} {r.score.total.toFixed(0)}</Tag>
                    <span className="text-sm underline">{t('common.why')}</span>
                  </button>
                  {open === r.id && (
                    <div className="mt-2 flex flex-col gap-3">
                      <ReleaseResults s={s} r={r} />
                      <div className="grid gap-3 md:grid-cols-[auto_1fr]">
                        <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={3} />
                        <WhyPanel r={r} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

/** Skill yang dibutuhkan lagu ini vs skill tiap anggota (✓ cukup / ✗ kurang) agar pemain bisa menyesuaikan. */
function SongNeedsCard({ s, g, p }: { s: GameState; g: Group; p: Production }) {
  const { t } = useGameT();
  const ms = members(s, g);
  const needs = songNeeds(p);
  const [open, setOpen] = useState(true);
  return (
    <div className="mt-3 border-4 border-night bg-night/50 p-2" data-testid="song-needs">
      <button className="flex w-full items-center gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <PxIcon name="star" /> <b className="flex-1 text-gold">{t('need.title')}</b>
        <span className="text-xs text-lilac">{p.demo ? `${p.demo.genre} · ${t('prod.choreo')} ${'★'.repeat(p.choreo_difficulty ?? 2)}` : t('need.pickDemo')}</span>
        <span>{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {needs.map((n) => {
            const avgV = ms.reduce((a, m) => a + m.stats[n.stat], 0) / Math.max(1, ms.length);
            const ok = avgV >= n.need;
            return (
              <li key={n.stat} className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2 text-sm">
                  <b className="w-24 shrink-0">{t(`stat.${n.stat}`)}</b>
                  <span className="relative h-3 flex-1 bg-night" aria-hidden>
                    <span className={`absolute inset-y-0 left-0 ${ok ? 'bg-mint' : 'bg-ruby'}`} style={{ width: `${Math.min(100, avgV)}%` }} />
                    <span className="absolute -top-1 h-5 w-1 bg-gold" style={{ left: `${n.need}%` }} />
                  </span>
                  <span className={`w-24 text-right text-xs ${ok ? 'text-mint' : 'text-ruby'}`}>{t('need.val', { avg: Math.round(avgV), need: n.need })}</span>
                </div>
                <div className="flex flex-wrap gap-1 pl-24 text-xs">
                  {ms.map((m) => {
                    const v = Math.round(m.stats[n.stat]);
                    const good = v >= n.need;
                    return <span key={m.id} className={`px-1 ${good ? 'bg-mint/30 text-mint' : 'bg-ruby/30 text-ruby'}`}>{m.stage_name} {v}{good ? '✓' : '✗'}</span>;
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {open && <p className="mt-1 text-xs text-lilac">{t('need.hint')}</p>}
    </div>
  );
}
