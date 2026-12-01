'use client';
import type { GameState, Release } from '@/engine';
import { idolTag } from '@/engine/idol';
import { releaseArtist } from '@/engine/collab';
import { useGameT } from './kit';

/** Kredit artis rilis: "A × B" untuk kolaborasi, plus "(Feat. X)" bila ada featuring. */
export function useArtist(s: GameState) {
  const { t } = useGameT();
  return (r: Release): string => {
    const base = releaseArtist(s, r);
    const f = r.feat ? s.idols[r.feat.idol_id] : undefined;
    return f ? t('credit.feat', { artist: base, name: idolTag(s, f) }) : base;
  };
}
