'use client';
import { PosterArt } from './hub/art';
import { useState } from 'react';
import type { GameState } from '@/engine';
import { calendar } from '@/engine';
import { balance, player } from '@/engine/core';
import { members } from '@/engine/group';
import { newsDef, NEWS_RESPONSES, pendingArticles, type Article } from '@/engine/news';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import type { Backdrop } from '@/scenes/performance';
import type { AnimationId } from '@/sprites/body/anchors';
import { hashString } from '@/sprites/color';
import { AlbumCover, Logo } from './assets';
import { IdolSprite, Modal, Portrait, PxIcon, Tag, useGameT } from './kit';
import { PerformanceView } from './PerformanceView';

export const NEWS_CATS = ['all', 'mine', 'gossip', 'release', 'chart', 'industry'] as const;
export const catOf = (a: Article): string => newsDef(a.def)?.cat ?? 'industry';
const CAT_TONE: Record<string, 'pink' | 'sky' | 'gold' | 'mint'> = { gossip: 'pink', release: 'sky', chart: 'gold', industry: 'mint' };
const THUMB: Record<string, string> = { gossip: '#C2447A', release: '#3F6FC4', chart: '#B9852A', industry: '#2F8F7A' };

/** Judul, isi, komentar, dan pemeran berita dari data + i18n. */
export function useArticle(s: GameState, a: Article) {
  const { t, num } = useGameT();
  const v: Record<string, string | number> = { ...a.vars };
  if (!v.agency) v.agency = s.agencies[s.groups[a.group_id ?? '']?.agency_id ?? s.player_agency_id]?.name ?? '';
  if (typeof v.show === 'string' && a.def === 'win') v.show = t(`show.${v.show}`);
  if (typeof v.ceremony === 'string') v.ceremony = t(`ceremony.${v.ceremony}`);
  if (typeof v.ev === 'string') v.ev = t(`cev.${v.ev}`);
  if (typeof v.topic === 'string') { v.event = t(String(v.ekey), a.vars); v.topic = t(`art.sc.${v.topic}`); }
  if (typeof v.resp === 'string') v.respText = t(`art.resp.${v.resp}`, v);
  if (typeof v.lost === 'number') v.lost = num(v.lost);
  if (typeof v.career === 'string') v.career = t(`alu.c.${v.career}`);
  if (typeof v.story === 'string') v.story = t(`lore.story.${v.story}`);
  if (typeof a.vars.flavor === 'string') v.flavor = t(`snk.f.${a.vars.flavor}`);
  if (a.def === 'nickname') v.nick = t(`nick.${a.vars.nick}`);
  if (a.def === 'legend') v.venue = t(`venue.${a.vars.venue}`);
  if (typeof a.vars.n === 'number' && ['popup', 'openhouse', 'houseLeak', 'snackHit', 'snackFlop'].includes(a.def)) v.n = num(a.vars.n);
  if (a.def === 'musical') v.show = t(`msc.s.${a.vars.show}`);
  if (a.def === 'sports') v.event = t(`sport.${a.vars.event}`);
  if (a.def === 'reunion') v.n = num(Number(a.vars.n));
  // pengumuman resmi (hiatus, bubar, dll.) memakai teks pop-up-nya
  const official = !newsDef(a.def);
  if (official) Object.assign(v, { managed: a.vars.managed ? t('news.project_end.managed') : t('news.project_end.external'), leftLine: a.vars.n ? t('news.project_renew.left', { left: a.vars.left ?? '' }) : t('news.project_renew.all') });
  const def = newsDef(a.def);
  const g = s.groups[a.group_id ?? ''];
  const cast = [a.idol_id, a.other_id].flatMap((id) => (id && s.idols[id] ? [s.idols[id]!] : []));
  const reporters = t('art.reporters').split('|');
  const h = hashString(a.id);
  return {
    title: official ? t(`news.${a.def}.title`, v) : t(`art.${a.def}.t${a.title}`, v),
    body: (official ? t(`news.${a.def}.body`, v) : t(`art.${a.def}.body`, v)).split('\n'),
    cast: cast.length ? cast : g ? members(s, g).slice(0, 6) : [],
    group: g,
    release: g && a.vars.title ? g.release_ids.map((id) => s.releases[id]).find((r) => r?.title === a.vars.title) : undefined,
    backdrop: (def?.art ?? 'tv_desk') as Backdrop,
    anim: (def?.anim ?? 'wave') as AnimationId,
    reporter: reporters[h % reporters.length]!,
    comments: [0, 1].map((k) => t(`art.q.${def?.tone ?? 'neutral'}.${((h + k) % 3) + 1}`)),
    views: t('art.views', { n: num(a.views) }),
  };
}

/** Tombol tanggapan resmi: skandal memakai event yang sama dengan Kotak Masuk. */
function Respond({ s, a }: { s: GameState; a: Article }) {
  const { t, money, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  if (a.event_id) {
    const e = s.events.find((x) => x.id === a.event_id);
    if (!e) return null;
    if (e.resolved) return <p className="border-l-4 border-[#1b1429] pl-2">{t('art.answered', { r: t(e.choices.find((c) => c.id === e.resolved)?.key ?? 'art.r.silent') })}</p>;
    return <div className="flex flex-wrap gap-1">{e.choices.map((c) => <button key={c.id} className="px-btn" onClick={() => dispatch({ type: 'respond_event', event_id: e.id, choice: c.id })}>{t(c.key)}</button>)}</div>;
  }
  if (a.until === undefined) return null;
  if (a.response) {
    const sign = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))}`;
    return (
      <div className="border-l-4 border-[#1b1429] pl-2" data-testid="article-answered">
        <p className="font-bold">{t('art.answered', { r: t(`art.r.${a.response}`, { m: money(balance.news.sue_cost) }) })}</p>
        {a.effect && <p>{t('art.effect', { fans: sign(a.effect.fans), mood: sign(a.effect.mood), buzz: sign(a.effect.buzz) })}</p>}
      </div>
    );
  }
  const list = NEWS_RESPONSES.filter((r) => r !== 'sue' || (newsDef(a.def)?.tone === 'bad' && player(s).staff.legal > 0));
  return (
    <div className="flex flex-col gap-2 border-4 border-ruby bg-snow p-2" data-testid="article-respond">
      <b>{t('art.answer', { n: Math.max(1, a.until - s.week) })}</b>
      <div className="grid grid-cols-2 gap-1">{list.map((r) => <button key={r} className={`px-btn ${r === 'silent' ? 'secondary' : ''}`} onClick={() => dispatch({ type: 'respond_article', article_id: a.id, response: r })} data-testid={`article-${r}`}>{t(`art.r.${r}`, { m: money(balance.news.sue_cost) })}</button>)}</div>
      <p>{t('art.answerHint')}</p>
    </div>
  );
}

/** Halaman artikel lengkap: judul, gambar adegan pixel, isi, komentar, tanggapan. */
export function ArticleView({ s, a }: { s: GameState; a: Article }) {
  const { t } = useGameT();
  const x = useArticle(s, a);
  const c = calendar(a.week);
  return (
    <article className="flex flex-col gap-2 border-4 border-night bg-[#F4EEFF] p-3 text-base text-[#1b1429]" data-testid="article">
      <header className="flex items-center justify-between border-b-4 border-double border-[#1b1429] pb-1"><b className="text-lg tracking-widest">K-POP DAILY</b><Tag tone={CAT_TONE[catOf(a)]}>{t(`art.cat.${catOf(a)}`)}</Tag></header>
      <h2 className="text-2xl leading-tight font-bold">{x.title}</h2>
      <p className="text-[#5b4b86]">{x.reporter} · {t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })} · {x.views}</p>
      <figure>
        {a.def === 'poster' && x.group && s.hub?.posters?.[x.group.id]
          ? <div className="flex justify-center bg-[#2a1f40] p-3"><PosterArt s={s} g={x.group} p={s.hub.posters[x.group.id]!} w={190} /></div>
          : x.cast.length
          ? <PerformanceView options={{ backdrop: x.backdrop, anim: x.anim, members: x.cast.map((i) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i) })), crowd: 0.6, accent: x.group?.official_colors[0] }} className="aspect-video max-h-[34dvh] w-full" />
          : <div className="flex justify-center p-6" style={{ background: THUMB[catOf(a)] }}><Logo name={String(a.vars.label ?? a.vars.group ?? a.vars.agency ?? 'NEWS').slice(0, 12)} color="#FFC857" style={0} scale={2} /></div>}
        <figcaption className="flex items-center gap-2 bg-[#1b1429] px-2 py-1 text-snow">
          {x.release && x.group && <AlbumCover s={s} g={x.group} title={x.release.title} concept={x.release.concept} seed={x.release.cover_seed} scale={0.5} />}
          <span className="min-w-0 truncate">{x.cast.map((i) => i.stage_name).join(', ') || String(a.vars.agency ?? '')}{x.group ? ` · ${x.group.name}` : ''}</span>
        </figcaption>
      </figure>
      {x.body.map((p, k) => <p key={k} className="leading-snug">{p}</p>)}
      <Respond s={s} a={a} />
      <section className="border-t-2 border-dashed border-[#1b1429] pt-1">
        <b>{t('art.comments')}</b>
        {x.comments.map((q, k) => <p key={k} className="mt-1 bg-snow px-2 py-1">💬 {q}</p>)}
      </section>
    </article>
  );
}

/** Kartu berita di daftar: gambar kecil + judul. */
export function ArticleCard({ s, a, onOpen, lead }: { s: GameState; a: Article; onOpen: () => void; lead?: boolean }) {
  const { t } = useGameT();
  const x = useArticle(s, a);
  const cat = catOf(a);
  const open = a.event_id ? s.events.some((e) => e.id === a.event_id && !e.resolved) : a.until !== undefined && !a.response;
  return (
    <button className={`flex w-full gap-2 border-4 bg-[#F4EEFF] p-2 text-left text-base text-[#1b1429] ${open ? 'border-ruby' : a.mine ? 'border-gold' : 'border-night'} ${lead ? 'flex-col' : 'items-center'}`} onClick={onOpen} data-testid="news-card">
      <span className={`flex shrink-0 items-end justify-center gap-1 overflow-hidden ${lead ? 'h-32 w-full pt-2' : 'h-20 w-20'}`} style={{ background: THUMB[cat] }}>
        {lead
          ? x.cast.length ? x.cast.slice(0, 5).map((i) => <IdolSprite key={i.id} app={i.appearance} outfit={outfitSprite(i)} anim={x.anim === 'sad' ? 'sad' : 'wave'} scale={2} />) : <span className="m-auto"><PxIcon name="news" scale={5} /></span>
          : x.release && x.group ? <span className="m-auto"><AlbumCover s={s} g={x.group} title={x.release.title} concept={x.release.concept} seed={x.release.cover_seed} scale={1} /></span>
          : x.cast[0] ? <Portrait app={x.cast[0].appearance} outfit={outfitSprite(x.cast[0])} scale={2.5} bg={THUMB[cat]} /> : <span className="m-auto"><PxIcon name="news" scale={3} /></span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap gap-1"><Tag tone={CAT_TONE[cat]}>{t(`art.cat.${cat}`)}</Tag>{open && <Tag tone="ruby">{t('art.needsAnswer')}</Tag>}</span>
        <b className={`line-clamp-3 leading-tight ${lead ? 'text-xl' : ''}`}>{x.title}</b>
        <span className="block text-[#5b4b86]">{x.views}</span>
      </span>
    </button>
  );
}

export function ArticleModal({ s, id, onClose, title }: { s: GameState; id: string; onClose: () => void; title?: string }) {
  const { t } = useGameT();
  const a = (s.articles ?? []).find((x) => x.id === id);
  if (!a) return null;
  const waiting = a.until !== undefined && !a.response;
  return (
    <Modal title={title ?? t('nav.news')} onClose={onClose} wide actions={<button className="px-btn secondary" onClick={onClose} data-testid="article-close">{t(waiting ? 'art.later' : 'common.back')}</button>}>
      <ArticleView s={s} a={a} />
    </Modal>
  );
}

/** Pop-up saat ada berita baru tentang artis kita yang bisa ditanggapi. */
export function ArticlePopup({ s, onDone }: { s: GameState; onDone: () => void }) {
  const { t } = useGameT();
  // id disimpan supaya hasil tanggapan tetap terlihat setelah dijawab
  const [id] = useState(() => pendingArticles(s)[0]?.id ?? '');
  return <ArticleModal s={s} id={id} onClose={onDone} title={t('art.mineNews')} />;
}
