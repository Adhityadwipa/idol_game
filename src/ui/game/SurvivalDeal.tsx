'use client';
import { useState } from 'react';
import { CONCEPTS, type Concept, type GameState } from '@/engine';
import { skillRank } from '@/engine/idol';
import { PROJECT_SIGN_FEE, PROJECT_YEARS } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { LIGHTSTICK_SHAPES, LOGO_STYLES, type LightstickShape } from '@/sprites/assets';
import { Lightstick, Logo } from './assets';
import { Modal, Portrait, PxIcon, useGameT } from './kit';
import { GROUP_COLORS } from './palette';

function YearPicker({ years, setYears }: { years: number; setYears: (n: number) => void }) {
  const { t } = useGameT();
  return (
    <div>
      <div className="mb-1 font-bold">{t('sdeal.years')}</div>
      <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label={t('sdeal.years')}>
        {PROJECT_YEARS.map((y) => (
          <button key={y} role="radio" aria-checked={years === y} data-testid="sdeal-year" className={`px-btn ${years === y ? 'gold' : 'secondary'}`} onClick={() => setYears(y)}>
            {t('sdeal.yearN', { n: y })}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Pop-up saat trainee kita masuk line-up debut survival: kelola grup sendiri atau serahkan ke penyelenggara. */
export function SurvivalDealModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const d = s.survival_deal;
  const g = d ? s.groups[d.group_id] : undefined;
  const [mode, setMode] = useState<'choose' | 'manage' | 'external'>('choose');
  const [years, setYears] = useState<number>(2);
  const [name, setName] = useState(g?.name ?? '');
  const [fandom, setFandom] = useState(g?.fandom_name ?? '');
  const [concept, setConcept] = useState<Concept>(g?.identity_concept ?? 'Fresh');
  const [colors, setColors] = useState<string[]>(g?.official_colors.slice(0, 2) ?? [GROUP_COLORS[0]!]);
  const [logo, setLogo] = useState(g?.logo_style ?? 0);
  const [ls, setLs] = useState<LightstickShape>(g?.lightstick ?? 'star');
  if (!d || d.status !== 'pending' || !g) return null;
  const ms = g.member_ids.map((id) => s.idols[id]).filter((i) => !!i);
  const mine = ms.filter((i) => i.agency_id === s.player_agency_id).length;
  const toggleColor = (c: string) => setColors((cs) => (cs.includes(c) ? (cs.length > 1 ? cs.filter((x) => x !== c) : cs) : [...cs, c].slice(-2)));
  const c0 = colors[0]!;
  const c1 = colors[colors.length - 1]!;
  return (
    <Modal wide title={t('sdeal.title')}
      actions={
        mode === 'choose' ? (
          <>
            <button className="px-btn secondary" onClick={() => setMode('external')} data-testid="sdeal-external">{t('sdeal.no')}</button>
            <button className="px-btn gold" onClick={() => setMode('manage')} data-testid="sdeal-manage"><PxIcon name="star" /> {t('sdeal.yes')}</button>
          </>
        ) : (
          <>
            <button className="px-btn secondary" onClick={() => setMode('choose')}>{t('common.back')}</button>
            {mode === 'manage' ? (
              <button className="px-btn gold" disabled={!name.trim()} data-testid="sdeal-confirm"
                onClick={() => dispatch({ type: 'survival_manage', group_id: g.id, years, name, fandom_name: fandom || `${name}ies`, colors, concept, logo_style: logo, lightstick: ls })}>
                <PxIcon name="check" /> {t('sdeal.confirmManage', { n: years })}
              </button>
            ) : (
              <button className="px-btn gold" data-testid="sdeal-confirm" onClick={() => dispatch({ type: 'survival_external', group_id: g.id, years })}>
                <PxIcon name="check" /> {t('sdeal.confirmExternal', { n: years })}
              </button>
            )}
          </>
        )
      }>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 border-4 border-gold p-2 px-dark" style={{ background: 'linear-gradient(#5A2245,#1b1429)' }}>
          <Logo name={mode === 'manage' ? name || 'LOGO' : g.name} color={c0} style={mode === 'manage' ? logo : g.logo_style} scale={2} />
          <div className="min-w-0">
            <div className="text-xl font-bold text-gold">{t('sdeal.head', { group: g.name, n: ms.length })}</div>
            <div className="text-sm text-lilac">{t('sdeal.body', { n: mine })}</div>
          </div>
        </div>
        <ul className="flex flex-wrap gap-1" data-testid="sdeal-lineup">
          {ms.map((i) => {
            const ours = i.agency_id === s.player_agency_id;
            return (
              <li key={i.id} className={`flex w-28 flex-col items-center border-4 p-1 text-center ${ours ? 'border-gold bg-violet' : 'border-night bg-night/70'}`}>
                <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                <b className="block w-full truncate text-sm">{i.stage_name}</b>
                <span className="text-xs text-lilac">{ours ? t('sdeal.ours') : (s.agencies[i.agency_id ?? '']?.name ?? '-')} · {skillRank(i)}</span>
              </li>
            );
          })}
        </ul>
        {mode === 'choose' && (
          <div className="grid gap-2 sm:grid-cols-2 text-sm">
            <div className="border-4 border-gold bg-night/70 p-2"><b className="text-gold">★ {t('sdeal.yes')}</b><p>{t('sdeal.manageInfo')}</p></div>
            <div className="border-4 border-violet bg-night/70 p-2"><b>{t('sdeal.no')}</b><p>{t('sdeal.externalInfo')}</p></div>
          </div>
        )}
        {mode === 'external' && (
          <>
            <YearPicker years={years} setYears={setYears} />
            <p className="text-sm text-lilac">{t('sdeal.externalInfo')}</p>
          </>
        )}
        {mode === 'manage' && (
          <>
            <div className="grid gap-2 md:grid-cols-2">
              <label className="flex flex-col gap-1">{t('grp.name')}<input className="px-input" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} data-testid="sdeal-name" /></label>
              <label className="flex flex-col gap-1">{t('grp.fandom')}<input className="px-input" maxLength={24} value={fandom} onChange={(e) => setFandom(e.target.value)} placeholder={name ? `${name}ies` : ''} /></label>
              <label className="flex flex-col gap-1">{t('grp.concept')}
                <select className="px-input" value={concept} onChange={(e) => setConcept(e.target.value as Concept)}>{CONCEPTS.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
              <YearPicker years={years} setYears={setYears} />
            </div>
            <div>
              <div className="mb-1">{t('grp.colors')}</div>
              <div className="flex flex-wrap gap-1">
                {GROUP_COLORS.map((c) => <button key={c} className={`h-11 w-11 border-4 ${colors.includes(c) ? 'border-snow' : 'border-night'}`} style={{ background: c }} onClick={() => toggleColor(c)} aria-label={c} aria-pressed={colors.includes(c)} />)}
              </div>
            </div>
            <div>
              <div className="mb-1">{t('grp.logo')}</div>
              <div className="flex flex-wrap gap-1">
                {Array.from({ length: LOGO_STYLES }, (_, k) => k).map((k) => (
                  <button key={k} className={`border-4 ${logo === k ? 'border-pink' : 'border-night'}`} onClick={() => setLogo(k)} aria-pressed={logo === k}>
                    <Logo name={name || 'LOGO'} color={c0} style={k} scale={1} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1">{t('grp.lightstick')}</div>
              <div className="flex flex-wrap gap-1">
                {LIGHTSTICK_SHAPES.map((k) => (
                  <button key={k} className={`border-4 ${ls === k ? 'border-pink' : 'border-night'}`} onClick={() => setLs(k)} aria-label={t(`ls.${k}`)} aria-pressed={ls === k}>
                    <Lightstick shape={k} color={c1} scale={1} />
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Logo name={name || 'LOGO'} color={c0} style={logo} scale={3} />
              <Lightstick shape={ls} color={c1} scale={3} />
              <p className="text-sm text-lilac">{t('sdeal.manageInfo')}</p>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/** Kontrak grup proyek berakhir: tawarkan kontrak trainee kepada anggota dari agensi lain. */
export function ProjectEndModal({ s }: { s: GameState }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const o = s.project_end_offer;
  if (!o) return null;
  const cash = s.agencies[s.player_agency_id]!.money;
  const list = o.idol_ids.map((id) => s.idols[id]).filter((i) => !!i);
  return (
    <Modal title={t('pend.title')}
      actions={<button className="px-btn" onClick={() => dispatch({ type: 'close_project_offer' })} data-testid="pend-close"><PxIcon name="check" /> {t('pend.done')}</button>}>
      <div className="flex flex-col gap-2">
        <p className="text-sm">{t('pend.body', { group: o.group_name })}</p>
        <ul className="flex flex-col gap-1">
          {list.map((i) => (
            <li key={i.id} className="flex items-center gap-2 border-4 border-night bg-night/70 p-1">
              <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
              <span className="min-w-0 flex-1 leading-tight">
                <b className="block truncate">{i.stage_name}</b>
                <span className="text-xs text-lilac">{s.agencies[i.agency_id ?? '']?.name ?? '-'} · {t('svi.skill')} {skillRank(i)}</span>
              </span>
              <button className="px-btn gold" disabled={cash < PROJECT_SIGN_FEE} onClick={() => dispatch({ type: 'sign_project_member', idol_id: i.id })} data-testid="pend-sign">
                {t('pend.sign')} · {money(PROJECT_SIGN_FEE)}
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-lilac">{t('pend.fx')}</p>
      </div>
    </Modal>
  );
}
