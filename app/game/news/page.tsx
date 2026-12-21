'use client';
import { useState } from 'react';
import { calendar } from '@/engine';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, useGameT } from '@/ui/game/kit';
import { ArticleCard, ArticleModal, catOf, NEWS_CATS } from '@/ui/game/News';

const PAGE = 15;

export default function NewsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const [cat, setCat] = useState<(typeof NEWS_CATS)[number]>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [n, setN] = useState(PAGE);
  const list = (s.articles ?? []).filter((a) => cat === 'all' || (cat === 'mine' ? a.mine : catOf(a) === cat));
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="news">{t('nav.news')}</PageTitle>
      <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label={t('nav.news')}>
        {NEWS_CATS.map((c) => <button key={c} role="tab" aria-selected={cat === c} className={`px-btn shrink-0 ${cat === c ? 'gold' : 'secondary'}`} onClick={() => { setCat(c); setN(PAGE); }}>{t(`art.cat.${c}`)}</button>)}
      </div>
      {!list.length && <Card><p className="flex items-center gap-2 text-lilac"><PxIcon name="news" /> {t('art.empty')}</p></Card>}
      <div className="grid gap-2 md:grid-cols-2" data-testid="news-list">
        {list.slice(0, n).map((a, k) => {
          const c = calendar(a.week);
          return (
            <div key={a.id} className={k === 0 ? 'md:col-span-2' : ''}>
              {(k === 0 || list[k - 1]!.week !== a.week) && <p className="mb-1 text-gold">{t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })}</p>}
              <ArticleCard s={s} a={a} lead={k === 0} onOpen={() => setOpen(a.id)} />
            </div>
          );
        })}
      </div>
      {list.length > n && <button className="px-btn secondary self-center" onClick={() => setN(n + PAGE)}>{t('art.more')}</button>}
      {open && <ArticleModal s={s} id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
