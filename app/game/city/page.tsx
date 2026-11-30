'use client';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { buildCity, type CitySpot } from '@/scenes/city';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';
import { useGame } from '@/game/store';
import { PageTitle, useGameT } from '@/ui/game/kit';

const PLACE_ROUTE: Record<string, string> = { tv: '/game/promo', venue: '/game/agency#concert', airport: '/game/promo', cafe: '/game/fandom', award: '/game/shows' };

export default function CityPage() {
  const { t } = useGameT();
  const router = useRouter();
  const onLayout = useCallback(
    ({ app, width, height }: StageInfo) => {
      const s = useGame.getState().state!;
      return buildCity(app, width, height, s, (spot: CitySpot) => {
        if (spot.kind === 'agency') router.push(spot.id === s.player_agency_id ? '/game' : `/game/industry?agency=${spot.id}`);
        else router.push(PLACE_ROUTE[spot.id] ?? '/game');
      });
    },
    [router],
  );
  return (
    <div>
      <PageTitle icon="home">{t('nav.city')}</PageTitle>
      <div className="px-panel p-2"><PixelStage onLayout={onLayout} className="aspect-[9/14] max-h-[72dvh] w-full sm:aspect-video" /></div>
      <p className="mt-2 text-sm text-lilac">{t('city.hint')}</p>
    </div>
  );
}
