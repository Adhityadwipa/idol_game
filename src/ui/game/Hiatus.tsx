'use client';
import { useState } from 'react';
import type { GameState } from '@/engine';
import { calendar } from '@/engine';
import { HIATUS_WEEKS } from '@/engine/hiatus';
import { members } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Logo } from './assets';
import { IdolSprite, Modal, Overlay, PxIcon, useGameT } from './kit';

/** Tombol hiatus untuk grup atau idol: pilih lama hiatus, atau kembali lebih cepat. */
export function HiatusButton({ s, kind, id }: { s: GameState; kind: 'group' | 'idol'; id: string }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [open, setOpen] = useState(false);
  const g = kind === 'group' ? s.groups[id] : undefined;
  const i = kind === 'idol' ? s.idols[id] : undefined;
  const onHiatus = g ? g.status === 'hiatus' && g.hiatus_until !== undefined : !!i?.hiatus_voluntary;
  if (onHiatus) {
    const left = g ? (g.hiatus_until ?? s.week) - s.week : i!.hiatus_weeks;
    return (
      <button className="px-btn secondary" onClick={() => dispatch({ type: 'end_hiatus', kind, id })} data-testid="hiatus-end">
        <PxIcon name="star" /> {t('hia.end', { n: Math.max(0, left) })}
      </button>
    );
  }
  return (
    <>
      <button className="px-btn secondary" onClick={() => setOpen(true)} data-testid="hiatus-open"><PxIcon name="home" /> {t(kind === 'group' ? 'hia.group' : 'hia.idol')}</button>
      {open && (
        <Modal title={t(kind === 'group' ? 'hia.group' : 'hia.idol')} onClose={() => setOpen(false)} actions={<button className="px-btn secondary" onClick={() => setOpen(false)}>{t('common.back')}</button>}>
          <p className="mb-2 text-sm">{t('hia.info', { name: g?.name ?? i?.stage_name ?? '' })}</p>
          <div className="grid grid-cols-2 gap-1">
            {HIATUS_WEEKS.map((w) => (
              <button key={w} className="px-btn" onClick={async () => { if (await dispatch({ type: 'start_hiatus', kind, id, weeks: w })) setOpen(false); }} data-testid="hiatus-weeks">{t('common.weeks', { n: w })}</button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

/** Pop-up berita pengumuman resmi (gaya halaman koran pixel). */
export function NewsPopup({ s }: { s: GameState }) {
  const { t, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const n = (s.news_popups ?? [])[0];
  if (!n) return null;
  const g = n.group_id ? s.groups[n.group_id] : undefined;
  const i = n.idol_id ? s.idols[n.idol_id] : undefined;
  const cast = i ? [i] : g ? members(s, g).slice(0, 6) : [];
  const c = calendar(n.week);
  const anim = n.kind === 'hiatus_start' || n.kind === 'disband' || n.kind === 'kicked' ? 'sad' : n.kind === 'hiatus_end' || n.kind === 'project_renew' ? 'celebrate' : 'wave';
  return (
    <Overlay label={t(`news.${n.kind}.title`)} testid="news-popup">
      <article className="flex max-h-[90dvh] w-full max-w-md flex-col gap-2 overflow-y-auto border-4 border-night bg-[#F4EEFF] p-3 text-[#1b1429] shadow-[6px_6px_0_#1b1429]" style={{ animation: 'px-pop .35s both' }}>
        <header className="flex items-center justify-between border-b-4 border-double border-[#1b1429] pb-1">
          <b className="text-lg tracking-widest">K-POP DAILY</b>
          <span className="text-xs">{t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })}</span>
        </header>
        <span className="self-start bg-ruby px-2 text-xs font-bold text-snow">{t(`news.${n.kind}.tag`)}</span>
        <h2 className="text-2xl leading-tight font-bold">{t(`news.${n.kind}.title`, n.vars)}</h2>
        <div className="flex items-end justify-center gap-1 bg-[#2a2140] p-2">
          {g && <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />}
          {cast.map((x) => <IdolSprite key={x.id} app={x.appearance} outfit={outfitSprite(x)} anim={anim} scale={2} />)}
        </div>
        <p className="text-base leading-snug">{t(`news.${n.kind}.body`, { ...n.vars, lost: num(Number(n.vars.lost ?? 0)), managed: n.vars.managed ? t('news.project_end.managed') : t('news.project_end.external'), leftLine: n.vars.n ? t('news.project_renew.left', { left: n.vars.left ?? '' }) : t('news.project_renew.all') })}</p>
        <button className="px-btn self-end" onClick={() => dispatch({ type: 'dismiss_news', news_id: n.id })} data-testid="news-ok">OK</button>
      </article>
    </Overlay>
  );
}
