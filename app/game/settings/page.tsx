'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { calendar } from '@/engine';
import { isPlausibleState } from '@/server/saveService';
import { getAuthMode } from '@/lib/auth';
import { LOCALES, type Locale } from '@/i18n';
import { useGame } from '@/game/store';
import { useAuth } from '@/ui/auth';
import { useSettings } from '@/ui/settings';
import { playSfx, setBgm } from '@/ui/sfx';
import { Card, PageTitle, useGameT, PxIcon } from '@/ui/game/kit';

function Row({ label, icon = 'settings', children }: { label: string; icon?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-h-12 flex-wrap items-center gap-3 border-b border-violet/60 py-1 last:border-0">
      <span className="flex w-48 items-center gap-2"><PxIcon name={icon} scale={2} /> {label}</span>
      {children}
    </label>
  );
}

export default function SettingsPage() {
  const { t } = useGameT();
  const router = useRouter();
  const st = useSettings();
  const s = useGame((x) => x.state)!;
  const slot = useGame((x) => x.slot);
  const dispatch = useGame((x) => x.dispatch);
  const user = useAuth((x) => x.user);
  const [bug, setBug] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => {
    void setBgm(st.bgm, st.sfx);
  }, [st.bgm, st.sfx]);
  const exportSave = () => {
    const blob = new Blob([JSON.stringify(s)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `k-agency-${calendar(s.week).year}-${s.week}.json`;
    a.click();
  };
  const importSave = async (file: File) => {
    const data = JSON.parse(await file.text()) as unknown;
    if (!isPlausibleState(data) || !slot) return setSent(t('set.importBad'));
    const client = useGame.getState().client;
    if (getAuthMode() === 'local') {
      const { createLocalStore } = await import('@/lib/save/localStore');
      await createLocalStore().put({ slot, userId: 'local-player', savedAt: Date.now(), version: data.version, data });
      await client.load(slot);
      await useGame.getState().open(slot);
      setSent(t('set.imported'));
    }
  };
  const sendBug = async () => {
    const body = JSON.stringify({ message: bug.slice(0, 2000), week: s.week, slot });
    if (getAuthMode() === 'supabase') {
      const r = await fetch('/api/bug', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      setSent(r.ok ? t('set.bugSent') : t('err.network'));
    } else {
      await navigator.clipboard?.writeText(`[K-Agency bug] seed ${s.seed} · slot ${slot} · week ${s.week}\n${bug}`).catch(() => undefined);
      setSent(t('set.bugCopied'));
    }
    setBug('');
  };
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="settings">{t('nav.settingsPage')}</PageTitle>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('set.display')}</h2>
        <Row label={t('settings.language')} icon="news">
          <select className="px-input" value={st.locale} onChange={(e) => st.setLocale(e.target.value as Locale)}>{LOCALES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
        </Row>
        <Row label={t('settings.textSize')} icon="info">
          <input type="range" min={100} max={150} step={5} value={Math.round(st.textScale * 100)} onChange={(e) => st.setTextScale(Number(e.target.value) / 100)} /> {Math.round(st.textScale * 100)}%
        </Row>
        <Row label={t('set.theme')} icon="star">
          <select className="px-input" value={st.theme} onChange={(e) => st.setTheme(e.target.value as 'dark' | 'light')}><option value="dark">{t('set.dark')}</option><option value="light">{t('set.light')}</option></select>
        </Row>
        <Row label={t('set.timeMode')} icon="clock">
          <select className="px-input" value={st.timeMode} onChange={(e) => st.setTimeMode(e.target.value as 'manual' | 'auto')}>
            <option value="manual">{t('set.timeManual')}</option>
            <option value="auto">{t('set.timeAuto')}</option>
          </select>
        </Row>
        <Row label={t('wk.setting')} icon="calendar"><input type="checkbox" className="h-6 w-6" checked={st.weekAnim} onChange={(e) => st.setWeekAnim(e.target.checked)} /></Row>
        <Row label={t('wks.setting')} icon="chart"><input type="checkbox" className="h-6 w-6" checked={st.weeklyShow} onChange={(e) => st.setWeeklyShow(e.target.checked)} /></Row>
        <Row label={t('settings.reduceMotion')} icon="clock"><input type="checkbox" className="h-6 w-6" checked={st.reduceMotion} onChange={(e) => st.setReduceMotion(e.target.checked)} /></Row>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('set.sound')}</h2>
        <Row label={t('set.sfx')} icon="music">
          <input type="range" min={0} max={100} value={Math.round(st.sfx * 100)} onChange={(e) => st.setSfx(Number(e.target.value) / 100)} onMouseUp={() => playSfx('coin', st.sfx)} /> {Math.round(st.sfx * 100)}%
        </Row>
        <Row label={t('set.bgm')} icon="mic"><input type="checkbox" className="h-6 w-6" checked={st.bgm} onChange={(e) => st.setBgmOn(e.target.checked)} /> <span className="text-sm text-lilac">{t('set.bgmHint')}</span></Row>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('set.game')}</h2>
        <Row label={t('set.offline')} icon="stamina"><input type="checkbox" className="h-6 w-6" checked={s.options.offline_stamina} onChange={(e) => dispatch({ type: 'set_option', key: 'offline_stamina', value: e.target.checked })} /></Row>
        <Row label={t('set.military')} icon="contract"><input type="checkbox" className="h-6 w-6" checked={s.options.realism_military} onChange={(e) => dispatch({ type: 'set_option', key: 'realism_military', value: e.target.checked })} /></Row>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('set.account')}</h2>
        <p className="mb-2">{getAuthMode() === 'local' ? t('mode.local.detail') : user?.email}</p>
        <div className="flex flex-wrap gap-2">
          <button className="px-btn secondary" onClick={exportSave}>{t('set.export')}</button>
          {getAuthMode() === 'local' && (
            <label className="px-btn secondary cursor-pointer">{t('set.import')}<input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && void importSave(e.target.files[0])} /></label>
          )}
          <button className="px-btn secondary" onClick={() => { useGame.getState().exit(); router.push('/'); }}>{t('set.toMenu')}</button>
          {user?.mode === 'supabase' && <button className="px-btn secondary" onClick={() => void useAuth.getState().signOut().then(() => router.push('/'))}>{t('auth.logout')}</button>}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('set.bug')}</h2>
        <textarea className="px-input min-h-24 w-full" maxLength={2000} value={bug} onChange={(e) => setBug(e.target.value)} aria-label={t('set.bug')} />
        <button className="px-btn mt-2" disabled={!bug.trim()} onClick={() => void sendBug()}>{t('set.bugSend')}</button>
        {sent && <p className="mt-2 text-mint" role="status">{sent}</p>}
      </Card>
    </div>
  );
}
