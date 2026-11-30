'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildShowcase } from '@/scenes/showcase';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';
import { useGame } from '@/game/store';
import type { SaveSummary, Slot } from '@/game/client';
import { calendar } from '@/engine';
import { loadOverrides } from '@/sprites/overrides';
import { demoIdols } from '@/ui/demoIdols';
import { useSettings } from '@/ui/settings';
import { Modal, useGameT } from '@/ui/game/kit';

const COLORS = ['#FF6FA8', '#4FA3FF', '#5ED6A0', '#FFC857', '#FF8C42', '#B39DDB', '#E0475B', '#2FA8A0'];

export default function Home() {
  const { t, money } = useGameT();
  const router = useRouter();
  const reduceMotion = useSettings((s) => s.reduceMotion);
  const client = useGame((s) => s.client);
  const start = useGame((s) => s.start);
  const open = useGame((s) => s.open);
  const [saves, setSaves] = useState<SaveSummary[] | null>(null);
  const [creating, setCreating] = useState<Slot | null>(null);
  const [deleting, setDeleting] = useState<Slot | null>(null);
  const [name, setName] = useState('Starlight Entertainment');
  const [color, setColor] = useState(COLORS[0]!);
  const [ready, setReady] = useState(false);
  const idols = useMemo(() => demoIdols(), []);

  const refresh = useCallback(() => client.list().then(setSaves).catch(() => setSaves([])), [client]);
  useEffect(() => {
    void loadOverrides().finally(() => setReady(true));
    void refresh();
  }, [refresh]);

  const onLayout = useCallback(({ app, width, height }: StageInfo) => buildShowcase(app, width, height, idols, reduceMotion), [idols, reduceMotion]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <section className="px-panel p-2">
        {ready ? <PixelStage onLayout={onLayout} className="aspect-[9/12] max-h-[60vh] w-full sm:aspect-video" /> : <div className="aspect-video max-h-[60vh]" />}
      </section>
      <section className="px-panel p-4">
        <h1 className="text-4xl font-bold text-pink">{t('app.title')}</h1>
        <p className="mb-3 text-lg">{t('app.tagline')}</p>
        <div className="grid gap-3 md:grid-cols-3">
          {([1, 2, 3] as Slot[]).map((slot) => {
            const sv = saves?.find((x) => x.slot === slot);
            const c = sv ? calendar(sv.week) : null;
            return (
              <div key={slot} className="flex flex-col gap-2 bg-night/60 p-3" data-testid={`slot-${slot}`}>
                <div className="font-bold text-gold">{t('land.slot', { slot })}</div>
                {sv && c ? (
                  <>
                    <div>{t('land.saveInfo', { agency: sv.agency, date: `${t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })}`, money: money(sv.money).replace('₩', '') })}</div>
                    <button className="px-btn" onClick={async () => { if (await open(slot)) router.push('/game'); }}>{t('land.continue')} ▶</button>
                    <button className="px-btn secondary" onClick={() => setDeleting(slot)}>{t('land.delete')}</button>
                  </>
                ) : (
                  <>
                    <div className="text-lilac">{t('land.empty')}</div>
                    <button className="px-btn" onClick={() => setCreating(slot)}>{t('land.new')}</button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
      {creating && (
        <Modal
          title={t('land.new')}
          onClose={() => setCreating(null)}
          actions={
            <button
              className="px-btn"
              data-testid="create-agency"
              onClick={async () => {
                await start(creating, name, color);
                router.push('/game');
              }}
            >
              {t('land.start')}
            </button>
          }
        >
          <label className="mb-1 block">{t('land.agencyName')}</label>
          <input className="px-input mb-3 w-full" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="mb-1">{t('land.agencyColor')}</div>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button key={c} className={`h-11 w-11 border-4 ${color === c ? 'border-snow' : 'border-night'}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} aria-pressed={color === c} />
            ))}
          </div>
        </Modal>
      )}
      {deleting && (
        <Modal
          title={t('land.delete')}
          onClose={() => setDeleting(null)}
          actions={
            <>
              <button className="px-btn secondary" onClick={() => setDeleting(null)}>{t('common.cancel')}</button>
              <button className="px-btn" onClick={async () => { await client.remove(deleting); setDeleting(null); void refresh(); }}>{t('common.confirm')}</button>
            </>
          }
        >
          <p>{t('land.deleteConfirm', { slot: deleting })}</p>
        </Modal>
      )}
    </div>
  );
}
