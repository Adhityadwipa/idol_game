'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildShowcase } from '@/scenes/showcase';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';
import { getAuthMode, LOCAL_USER } from '@/lib/auth';
import { createLocalStore } from '@/lib/save/localStore';
import { loadOverrides } from '@/sprites/overrides';
import { demoIdols } from '@/ui/demoIdols';
import { useSettings, useT } from '@/ui/settings';

export default function Home() {
  const t = useT();
  const reduceMotion = useSettings((s) => s.reduceMotion);
  const [slots, setSlots] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const idols = useMemo(() => demoIdols(), []);

  useEffect(() => {
    void loadOverrides().finally(() => setReady(true));
    if (getAuthMode() === 'local')
      createLocalStore()
        .list(LOCAL_USER.id)
        .then((r) => setSlots(r.length))
        .catch(() => setSlots(0));
  }, []);

  const onLayout = useCallback(
    ({ app, width, height }: StageInfo) => buildShowcase(app, width, height, idols, reduceMotion),
    [idols, reduceMotion],
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <section className="px-panel p-3">
        {ready ? <PixelStage onLayout={onLayout} className="aspect-[9/14] max-h-[78vh] w-full sm:aspect-video" /> : <div className="aspect-[9/14] max-h-[78vh] sm:aspect-video" />}
      </section>
      <section className="px-panel flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="flex-1">
          <h1 className="text-4xl font-bold text-pink">{t('app.title')}</h1>
          <p className="text-lg">{t('app.tagline')}</p>
          <p className="text-lilac">{t('home.comingSoon')}</p>
          {slots !== null && <p className="text-lilac">{t('home.saveStatus', { count: slots })}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link className="px-btn" href="/dev/sprites">
            {t('nav.devSprites')}
          </Link>
          <Link className="px-btn secondary" href="/dev/outfits">
            {t('nav.devOutfits')}
          </Link>
        </div>
      </section>
    </div>
  );
}
