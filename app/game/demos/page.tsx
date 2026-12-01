'use client';
import type { DemoItem } from '@/engine/demos';
import { demoGrade } from '@/engine/demos';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';

const GRADE_COLOR: Record<string, string> = { SS: '#FFC857', S: '#FF6FA8', A: '#5ED6A0', B: '#4FA3FF', C: '#B39DDB' };

/** Kartu demo: grade berwarna, genre, komposer, bar kualitas & hook. */
function DemoCard({ d, action }: { d: DemoItem; action: React.ReactNode }) {
  const { t } = useGameT();
  const g = demoGrade(d);
  const c = GRADE_COLOR[g]!;
  return (
    <div className="flex flex-col gap-1 border-4 bg-night/70 p-2" style={{ borderColor: c }} data-testid="demo-card">
      <div className="flex items-center gap-2">
        {/* kaset pixel */}
        <span className="relative flex h-9 w-12 shrink-0 items-center justify-center border-2 border-night" style={{ background: c }} aria-hidden>
          <span className="h-3 w-3 rounded-full border-2 border-night bg-snow" />
          <span className="ml-1 h-3 w-3 rounded-full border-2 border-night bg-snow" />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block truncate">{d.genre}</b>
          <span className="block truncate text-xs text-lilac">{d.composer}</span>
        </div>
        <span className="px-1.5 text-lg font-bold text-[#1b1429]" style={{ background: c }}>{g}</span>
      </div>
      {(['quality', 'hook'] as const).map((k) => (
        <div key={k} className="flex items-center gap-2 text-xs">
          <span className="w-14 text-lilac">{t(`demo.${k}`)}</span>
          <span className="h-2.5 flex-1 bg-night"><span className="block h-full" style={{ width: `${d[k]}%`, background: c }} /></span>
          <b className="w-6 text-right">{d[k]}</b>
        </div>
      ))}
      {action}
    </div>
  );
}

/** Pasar demo: tawaran demo mingguan dari komposer; beli untuk koleksi, pakai nanti di tahap 1 produksi. */
export default function DemosPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const cash = s.agencies[s.player_agency_id]!.money;
  const offers = [...(s.demo_offers ?? [])].sort((a, b) => a.price - b.price);
  const lib = s.demo_library ?? [];
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="music" right={<Tag tone="gold">{t('demo.libCount', { n: lib.length })}</Tag>}>{t('nav.demos')}</PageTitle>
      <p className="text-sm text-lilac">{t('demo.info')}</p>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('demo.offers')}</h2>
        {!offers.length ? <p className="text-sm text-lilac">{t('demo.noOffers')}</p> : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((d) => (
              <DemoCard key={d.id} d={d} action={
                <div className="flex items-center gap-2">
                  <span className="flex-1 text-xs text-lilac">{t('demo.expires', { n: Math.max(0, (d.expires ?? s.week) - s.week) })}</span>
                  <button className="px-btn gold" disabled={cash < d.price || lib.length >= 12} onClick={() => dispatch({ type: 'buy_demo', offer_id: d.id })} data-testid="demo-buy">{t('demo.buy')} · {money(d.price)}</button>
                </div>
              } />
            ))}
          </div>
        )}
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('demo.library')}</h2>
        {!lib.length ? <p className="text-sm text-lilac">{t('demo.noLib')}</p> : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="demo-library">
            {lib.map((d) => (
              <DemoCard key={d.id} d={d} action={
                <div className="flex items-center gap-2">
                  <span className="flex flex-1 items-center gap-1 text-xs text-mint"><PxIcon name="check" /> {t('demo.ready')}</span>
                  <button className="px-btn secondary" onClick={() => dispatch({ type: 'sell_demo', demo_id: d.id })}>{t('demo.sell')} · {money(Math.round(d.price / 2))}</button>
                </div>
              } />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
