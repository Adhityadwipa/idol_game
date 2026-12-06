'use client';
import { useEffect, useState } from 'react';
import { idolTag } from '@/engine/idol';
import type { AwardResult, GameState, Idol } from '@/engine';
import { members } from '@/engine/group';
import { CEREMONIES, DAESANG } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import type { Backdrop } from '@/scenes/performance';
import type { AnimationId } from '@/sprites/body/anchors';
import { useSettings } from '../settings';
import { Logo } from './assets';
import { CategoryView, showCategories, useAwardShow, type AwardShowItem } from './AwardShow';
import { PxIcon, Tag, useGameT } from './kit';
import { PerformanceView } from './PerformanceView';

type Step =
  | { kind: 'carpet' }
  | { kind: 'interview' }
  | { kind: 'opening' }
  | { kind: 'stage'; gid: string }
  | { kind: 'cat'; cat: AwardResult; n: number }
  | { kind: 'speech'; cat: AwardResult }
  | { kind: 'ending' };

const hash = (x: string) => [...x].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function attendeesOf(s: GameState, q: AwardShowItem): Idol[] {
  const out: Idol[] = [];
  for (const gid of q.groups) { const g = s.groups[gid]; if (g) out.push(...members(s, g)); }
  for (const id of q.idols) { const i = s.idols[id]; if (i && !out.includes(i)) out.push(i); }
  return out.slice(0, 9);
}

function winnersOf(s: GameState, a: AwardResult): Idol[] {
  if (a.winner_idol) return [s.idols[a.winner_idol]].filter((x): x is Idol => !!x);
  const g = s.groups[a.winner_group];
  return g ? members(s, g) : [];
}

const isMine = (s: GameState, a: AwardResult) => (a.winner_idol ? s.idols[a.winner_idol]?.agency_id : s.groups[a.winner_group]?.agency_id) === s.player_agency_id;

/** Teks yang diketik huruf demi huruf. */
function Typewriter({ text, onDone }: { text: string; onDone?: () => void }) {
  const reduce = useSettings((x) => x.reduceMotion);
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (n >= text.length) { onDone?.(); return; }
    const tm = window.setTimeout(() => setN((x) => Math.min(text.length, x + 2)), 28);
    return () => window.clearTimeout(tm);
  }, [n, text, onDone]);
  return <>{text.slice(0, n)}{n < text.length ? '▌' : ''}</>;
}

/** Adegan bercerita: panggung pixel + kotak dialog (pembicara + teks diketik) + tombol lanjut. */
function SceneStep({ title, icon, backdrop, anim, cast, speaker, text, step, total, onNext, onSkip, children, confetti, walkIn, accent, nextLabel }: {
  title: string; icon: string; backdrop: Backdrop; anim: AnimationId; cast: Idol[]; speaker: string; text: string; step: number; total: number;
  onNext: () => void; onSkip: () => void; children?: React.ReactNode; confetti?: boolean; walkIn?: boolean; accent?: string; nextLabel: string;
}) {
  const { t } = useGameT();
  const [typed, setTyped] = useState(false);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0b0712]/90 p-3" role="dialog" aria-modal aria-label={title} data-testid="ceremony">
      <div className="flex max-h-full w-full max-w-xl flex-col gap-2 overflow-y-auto border-4 border-gold p-3" style={{ background: 'radial-gradient(circle at 50% 0%, #5A3B7A 0%, #1b1429 60%)' }}>
        <div className="flex items-center gap-2">
          <PxIcon name={icon} scale={2} />
          <div className="flex-1">
            <div className="font-bold text-gold">{title}</div>
            <div className="text-xs text-lilac">{t('aws.step', { n: step + 1, total })}</div>
          </div>
          <button className="px-btn secondary" onClick={onSkip}>{t('aws.skip')}</button>
        </div>
        <PerformanceView options={{ backdrop, anim, members: cast.map((i) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage') })), crowd: 0.9, confetti, walkIn, accent: accent ?? '#FFC857' }} className="aspect-video max-h-[34dvh] w-full" />
        <div className="flex min-h-20 items-start gap-2 border-4 border-night bg-night/85 p-2" data-testid="ceremony-dialog">
          <PxIcon name="mic" />
          <p className="text-sm"><b className="text-gold">{speaker}:</b> <Typewriter key={text} text={text} onDone={() => setTyped(true)} /></p>
        </div>
        {children}
        <button className="px-btn gold" onClick={onNext} data-testid="ceremony-next" style={{ opacity: typed ? 1 : 0.6 }}>{nextLabel}</button>
      </div>
    </div>
  );
}

/** Upacara lengkap: karpet merah → wawancara → pembukaan MC → special stage → pembacaan nominasi & penghargaan → pidato → penutup. */
export function AwardCeremony({ s, q }: { s: GameState; q: AwardShowItem }) {
  const { t, num } = useGameT();
  const next = useAwardShow((x) => x.next);
  const [i, setI] = useState(0);
  const cats = showCategories(s, q.ceremony, q.year);
  const cast = attendeesOf(s, q);
  // artis lain yang hadir (nominasi dari agensi lain): satu perwakilan per grup agar aula terasa ramai
  const others = [...new Set(cats.flatMap((c) => [...c.nominees, ...(c.nominee_idols ?? [])]))]
    .map((id) => s.groups[id]?.member_ids[0] ?? id).map((id) => s.idols[id]).filter((x): x is Idol => !!x && x.agency_id !== s.player_agency_id && !cast.includes(x)).slice(0, 6);
  const crowdCast = [...cast.slice(0, 5), ...others].slice(0, 10);
  const ourGroups = q.groups.map((id) => s.groups[id]).filter((g): g is NonNullable<typeof g> => !!g);
  const lead = ourGroups[0];
  const fandom = lead?.fandom_name ?? 'fans';
  const agency = s.agencies[s.player_agency_id]!.name;
  const mcs = (s.celebs ?? []).filter((c) => c.kind === 'mc');
  const h = hash(q.ceremony + q.year);
  const mc = mcs.length ? [mcs[h % mcs.length]!.name, mcs[(h + 1) % mcs.length]!.name].filter((v, k, a) => a.indexOf(v) === k).join(' & ') : t('cer.mcDefault');
  const cerName = t(`ceremony.${q.ceremony}`);
  const cer = CEREMONIES.find((c) => c.id === q.ceremony);
  const steps: Step[] = [{ kind: 'carpet' }, { kind: 'interview' }, { kind: 'opening' }];
  for (const gid of q.stage) if (s.groups[gid]) steps.push({ kind: 'stage', gid });
  cats.forEach((c, n) => {
    steps.push({ kind: 'cat', cat: c, n });
    if (isMine(s, c) && steps.filter((x) => x.kind === 'speech').length < 3) steps.push({ kind: 'speech', cat: c });
  });
  steps.push({ kind: 'ending' });
  const st = steps[Math.min(i, steps.length - 1)]!;
  const done = () => { setI(0); next(); };
  const go = () => (i + 1 < steps.length ? setI(i + 1) : done());
  const total = steps.length;
  const common = { step: i, total, onNext: go, onSkip: done, nextLabel: i + 1 < total ? t('cer.next') : t('aws.finish') };
  const wins = s.awards.filter((a) => a.ceremony === q.ceremony && a.year === q.year && isMine(s, a));
  const reporterLines = ['cer.press1', 'cer.press2', 'cer.press3'];
  const star = cast[h % Math.max(1, cast.length)];

  switch (st.kind) {
    case 'carpet':
      return (
        <SceneStep key="carpet" {...common} title={`${cerName} · ${t('cer.carpet')}`} icon="camera" backdrop="red_carpet" anim="walk" walkIn cast={crowdCast} speaker={t('cer.reporter')} accent={lead?.official_colors[0]}
          text={t('cer.carpetLine', { group: lead?.name ?? star?.stage_name ?? agency, ceremony: cerName })}>
          <div className="flex flex-wrap gap-1">{ourGroups.map((g) => <span key={g.id} className="bg-night/70 px-1"><Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /></span>)}<Tag tone="pink">{t('cer.flash')}</Tag></div>
        </SceneStep>
      );
    case 'interview':
      return (
        <SceneStep key="interview" {...common} title={`${cerName} · ${t('cer.interview')}`} icon="mic" backdrop="red_carpet" anim="wave" cast={star ? [star] : cast} speaker={star?.stage_name ?? agency} accent={lead?.official_colors[0]}
          text={t(reporterLines[h % reporterLines.length]!, { fandom, name: (star ? idolTag(s, star) : undefined) ?? '', ceremony: cerName })} />
      );
    case 'opening':
      return (
        <SceneStep key="opening" {...common} title={`${cerName} · ${t('cer.opening')}`} icon="star" backdrop="award_hall" anim="sit" cast={crowdCast} speaker={mc}
          text={t('cer.openLine', { ceremony: cerName, y: q.year, kind: cer ? t(`aw.kind.${cer.kind}`) : '' , n: cats.length })} />
      );
    case 'stage': {
      const g = s.groups[st.gid]!;
      return (
        <SceneStep key={`stage-${st.gid}`} {...common} title={`${cerName} · ${t('cer.special')}`} icon="concert" backdrop="concert" anim="dance-4" cast={members(s, g)} speaker={mc} accent={g.official_colors[0]}
          text={t('cer.stageLine', { group: g.name })} />
      );
    }
    case 'cat':
      return <CategoryView key={`cat-${st.n}`} s={s} q={q} cat={st.cat} step={i} total={total} onNext={go} onSkip={done} mc={mc} heading={`${cerName} ${q.year}`} />;
    case 'speech': {
      const ws = winnersOf(s, st.cat);
      const who = st.cat.winner_idol ? (ws[0] ? idolTag(s, ws[0]) : undefined) : s.groups[st.cat.winner_group]?.name;
      const lines = ['cer.speech1', 'cer.speech2', 'cer.speech3', 'cer.speech4'];
      const big = DAESANG.includes(st.cat.category);
      return (
        <SceneStep key={`speech-${st.cat.category}`} {...common} title={`${cerName} · ${t('cer.speech')}`} icon="trophy" backdrop="award" anim="celebrate" cast={ws} speaker={ws[h % Math.max(1, ws.length)]?.stage_name ?? who ?? agency} confetti
          text={t(lines[hash(st.cat.category) % lines.length]!, { fandom, agency, award: t(`award.${st.cat.category}`), name: who ?? '' }) + (big ? ` ${t('cer.speechBig')}` : '')}>
          <div className="flex items-center justify-center gap-2 border-4 border-gold bg-gold/20 p-2" style={{ animation: 'px-pop .4s both' }}>
            <PxIcon name="trophy" scale={3} />
            <div><b className="block text-gold">{t(`award.${st.cat.category}`)}</b><span className="text-sm">{who}</span></div>
          </div>
        </SceneStep>
      );
    }
    case 'ending':
      return (
        <SceneStep key="ending" {...common} title={`${cerName} · ${t('cer.ending')}`} icon="camera" backdrop="award" anim="wave" cast={crowdCast} speaker={mc} confetti={wins.length > 0}
          text={wins.length ? t('cer.endWin', { n: wins.length, agency }) : t('cer.endNoWin', { agency })}>
          <div className="flex flex-col gap-1 bg-night/70 p-2" data-testid="ceremony-summary">
            <b className="text-gold">{t('cer.summary')}</b>
            {wins.length ? wins.map((a) => (
              <span key={a.category} className="flex items-center gap-1 text-sm"><PxIcon name="trophy" /> {t(`award.${a.category}`)} · {a.winner_idol ? s.idols[a.winner_idol]?.stage_name : s.groups[a.winner_group]?.name}</span>
            )) : <span className="text-sm text-lilac">{t('cer.noTrophy')}</span>}
            <span className="text-sm text-mint">{t('cer.fans', { n: num(8000 * Math.max(1, ourGroups.length)) })}</span>
          </div>
        </SceneStep>
      );
  }
}
