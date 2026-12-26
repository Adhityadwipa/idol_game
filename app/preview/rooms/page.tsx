'use client';
// Pratinjau semua ruangan gedung untuk ditinjau pemilik. Tidak ditautkan dari menu. Level fasilitas: ?lvl=0..10
import { makeRng } from '@/engine/core';
import { generateIdol } from '@/engine/idol';
import type { Activity, FacilityId } from '@/engine/types';
import { newGame } from '@/engine/world';
import { BuildingScene } from '@/scenes/building';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';

const ACTS: Activity[] = ['vocal', 'dance', 'rap', 'producing', 'variety', 'gym', 'dance', 'counseling', 'vocal'];

function mount({ app, width, height }: StageInfo) {
  const lvl = Math.max(0, Math.min(10, Number(new URLSearchParams(window.location.search).get('lvl') ?? 2) || 0));
  const state = newGame({ seed: 7, agencyName: 'Preview' });
  const agency = state.agencies[state.player_agency_id]!;
  agency.level = Math.max(1, lvl);
  for (const f of Object.keys(agency.facilities) as FacilityId[]) agency.facilities[f] = lvl;
  ACTS.forEach((activity, k) => {
    const idol = generateIdol(state, makeRng(50 + k), { quality: 0.5 });
    state.idols[idol.id] = { ...idol, agency_id: agency.id, activity, status: k < 5 ? 'active' : 'trainee' };
  });
  const scene = new BuildingScene(app, width, height, { onIdol() {}, onRoom() {}, reduceMotion: false });
  scene.update(state);
  return () => scene.destroy();
}

export default function RoomsPreview() {
  return (
    <div className="h-dvh w-full">
      <PixelStage fit="fill" className="h-full w-full" onLayout={mount} />
    </div>
  );
}
