'use client';
import { useState } from 'react';
import type { GameState, SurvivalContestant } from '@/engine';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { survivalBrand } from '@/engine/stage';
import { Logo } from './assets';
import { IdolSprite, Modal, Portrait, PxIcon, Tag, useGameT } from './kit';

/** Logo + nama acara survival musim itu (unik per tahun). */
export function ShowBadge({ year, scale = 2 }: { year: number; scale?: number }) {
  const b = survivalBrand(year);
  return <span className="inline-flex items-center gap-2"><Logo name={b.name.split(' ').map((w) => w[0]).join('')} color={b.color} style={b.logo} scale={scale} /><b style={{ color: b.color }}>{b.name}</b></span>;
}

function Row({ s, c, mine, out }: { s: GameState; c: SurvivalContestant; mine: boolean; out: boolean }) {
  const { t, num } = useGameT();
  const i = s.idols[c.idol_id]!;
  return (
    <li className={`flex items-center gap-2 px-1 ${mine ? 'border-2 border-gold bg-violet' : 'bg-night/60'} ${out ? 'opacity-60' : ''}`} data-testid={mine ? 'scut-mine' : undefined}>
      <span className={`w-8 text-right font-bold ${c.rank <= 3 ? 'text-gold' : ''}`}>#{c.rank}</span>
      <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold">{i.stage_name} {mine && <PxIcon name="star" />}</div>
        <div className="truncate text-sm text-lilac">{s.agencies[c.agency_id]?.name}</div>
      </div>
      <Tag tone={out ? 'ruby' : 'mint'}>{t(out ? 'scut.out' : 'scut.pass')}</Tag>
      <span className="w-24 text-right text-sm tabular-nums" title={`${t('scut.votes')} ${num(c.votes ?? 0)}`}><b>{num(c.points ?? c.votes ?? 0)}</b><br /><span className="text-lilac">🗳 {num(c.votes ?? 0)}</span></span>
    </li>
  );
}

/** Pop-up tiap tahap eliminasi survival: trainee kita + daftar semua finalis tahap ini. */
export function SurvivalCutModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [all, setAll] = useState(false);
  const p = s.survival_popup!;
  const sv = s.survival;
  const close = () => dispatch({ type: 'dismiss_survival_popup' });
  // finalis tahap ini = yang masih bertahan + yang baru tersingkir di episode ini
  const field = (sv?.contestants ?? []).filter((c) => c.eliminated_round === null || c.out_episode === p.episode).sort((a, b) => a.rank - b.rank);
  const isMine = (c: SurvivalContestant) => c.agency_id === s.player_agency_id;
  const mine = field.filter(isMine);
  const podium = [1, 0, 2].map((k) => field[k]).filter((c): c is SurvivalContestant => !!c);
  return (
    <Modal title={t('scut.title', { ep: p.episode, name: survivalBrand(sv?.year ?? 1).name })} onClose={close} wide actions={<>
      <button className="px-btn secondary" aria-pressed={all} onClick={() => setAll(!all)}>{t(all ? 'scut.mineOnly' : 'scut.all', { n: field.length })}</button>
      <button className="px-btn gold" onClick={close}>{t('common.close')}</button>
    </>}>
      <div className="mb-2"><ShowBadge year={sv?.year ?? 1} /></div>
      <div className="px-dots mb-3 flex items-end justify-center gap-2 rounded-lg px-2 pt-3" data-testid="podium">
        {podium.map((c) => {
          const i = s.idols[c.idol_id]!;
          const k = field.indexOf(c);
          return (
            <div key={c.idol_id} className="px-boing flex min-w-0 flex-1 flex-col items-center" style={{ animationDelay: `${(2 - k) * 0.5}s` }}>
              <IdolSprite app={i.appearance} outfit={outfitSprite(i)} anim={k ? 'wave' : 'celebrate'} scale={2} />
              <div className={`w-full rounded-t-md p-1 text-center text-[#1b1429] ${['bg-gold', 'bg-[#dfe4ef]', 'bg-[#e0a070]'][k]}`} style={{ height: [84, 68, 58][k] }}>
                <b className="block text-lg leading-none">#{k + 1}</b>
                <span className="block truncate text-sm font-bold">{i.stage_name}</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mb-2 text-lilac">{t('scut.info', { cut: p.cut })} {t('scut.rankRule')}</p>
      <ol className="flex flex-col gap-1">
        {(all ? field : mine).map((c) => <Row key={c.idol_id} s={s} c={c} mine={isMine(c)} out={c.eliminated_round !== null} />)}
      </ol>
    </Modal>
  );
}
