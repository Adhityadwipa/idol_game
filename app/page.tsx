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
import { useAuth } from '@/ui/auth';
import { getAuthMode } from '@/lib/auth';
import { createLocalClient } from '@/game/client';
import Link from 'next/link';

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
  const [legacy, setLegacy] = useState<Slot | null>(null);
  const [ready, setReady] = useState(false);
  const idols = useMemo(() => demoIdols(), []);

  const authReady = useAuth((x) => x.ready);
  const user = useAuth((x) => x.user);
  const [localToImport, setLocalToImport] = useState<number>(0);
  const refresh = useCallback(() => client.list().then(setSaves).catch(() => setSaves([])), [client]);
  useEffect(() => {
    void loadOverrides().finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (!authReady || !user) return;
    void refresh();
    // login pertama: tawarkan pindah save lokal ke akun
    if (user.mode === 'supabase')
      void createLocalClient().list().then((l) => setLocalToImport(l.length)).catch(() => undefined);
  }, [authReady, user, refresh]);
  const importLocal = async () => {
    const local = createLocalClient();
    const list = await local.list();
    const saves = [];
    for (const sv of list) {
      const r = await local.load(sv.slot);
      if (r) saves.push({ slot: sv.slot, state: r.state });
    }
    const res = await fetch('/api/saves/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ saves }) });
    const imported = (await res.json()) as number[];
    if (Array.isArray(imported)) for (const s of imported) await local.remove(s as 1 | 2 | 3);
    useGame.getState().toast({ key: 'auth.imported', vars: { n: Array.isArray(imported) ? imported.length : 0 }, tone: 'good' });
    setLocalToImport(0);
    void refresh();
  };

  const onLayout = useCallback(({ app, width, height }: StageInfo) => buildShowcase(app, width, height, idols, reduceMotion), [idols, reduceMotion]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <section className="px-panel p-2">
        {ready ? <PixelStage onLayout={onLayout} className="aspect-[9/12] max-h-[60vh] w-full sm:aspect-video" /> : <div className="aspect-video max-h-[60vh]" />}
      </section>
      <section className="px-panel p-4">
        <h1 className="text-4xl font-bold text-pink">{t('app.title')}</h1>
        <p className="mb-3 text-lg">{t('app.tagline')}</p>
        {authReady && !user && getAuthMode() === 'supabase' && (
          <div className="mb-3 flex flex-wrap items-center gap-3 bg-night/60 p-3">
            <span className="flex-1">{t('auth.required')}</span>
            <Link className="px-btn" href="/login">{t('auth.login.title')}</Link>
            <Link className="px-btn secondary" href="/signup">{t('auth.signup.title')}</Link>
          </div>
        )}
        <div className={`grid gap-3 md:grid-cols-3 ${user ? '' : 'pointer-events-none opacity-40'}`}>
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
                    <button className="px-btn" onClick={() => { setLegacy(null); setCreating(slot); }}>{t('land.new')}</button>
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
                await start(creating, name, color, legacy ?? undefined);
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
          {/* generasi kedua: bawa warisan dari simpanan lain (simpanan lama tetap utuh) */}
          {(saves ?? []).some((x) => x.slot !== creating && x.week > 48) && (
            <div className="mt-3 flex flex-col gap-1">
              <div>{t('land.legacy')}</div>
              <button className={`px-btn ${legacy === null ? 'gold' : 'secondary'}`} aria-pressed={legacy === null} onClick={() => setLegacy(null)}>{t('land.legacyNone')}</button>
              {(saves ?? []).filter((x) => x.slot !== creating && x.week > 48).map((x) => <button key={x.slot} className={`px-btn ${legacy === x.slot ? 'gold' : 'secondary'}`} aria-pressed={legacy === x.slot} onClick={() => setLegacy(x.slot)} data-testid="legacy-pick">{t('land.legacyFrom', { agency: x.agency })}</button>)}
              <p className="text-lilac">{t('land.legacyInfo')}</p>
            </div>
          )}
        </Modal>
      )}
      {localToImport > 0 && (
        <Modal
          title={t('auth.importTitle')}
          onClose={() => setLocalToImport(0)}
          actions={
            <>
              <button className="px-btn secondary" onClick={() => setLocalToImport(0)}>{t('common.cancel')}</button>
              <button className="px-btn" onClick={() => void importLocal()}>{t('auth.import')}</button>
            </>
          }
        >
          <p>{t('auth.importBody', { n: localToImport })}</p>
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
