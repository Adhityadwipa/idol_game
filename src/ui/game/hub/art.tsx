'use client';
// Gambar pixel kecil untuk Dunia Idol: simbol cerita MV, minuman kafe, dan pilihan bersama.
import type { GameState, Group, Idol } from '@/engine';
import { outfitSprite } from '@/engine/style';
import { Portrait, PxIcon } from '../kit';

const PAL: Record<string, string> = { k: '#1b1429', w: '#F4EEFF', g: '#FFC857', p: '#FF6FA8', r: '#E0475B', b: '#4FA3FF', v: '#7A5FA3', c: '#9BE7FF', n: '#8A5A3B', m: '#5ED6A0', s: '#C0C0C8' };
const SYMBOLS: Record<string, string[]> = {
  clock: ['..kkkkkk..', '.kggggggk.', 'kgwwwwwwgk', 'kgwwkwwwgk', 'kgwwkwwwgk', 'kgwwkkkwgk', 'kgwwwwwwgk', 'kgwwwwwwgk', '.kggggggk.', '..kkkkkk..'],
  train: ['.kkkkkkkk.', 'kbbbbbbbbk', 'kbccbbccbk', 'kbccbbccbk', 'kbbbbbbbbk', 'kbggbbggbk', 'kbbbbbbbbk', '.kkkkkkkk.', '..k....k..', '.kk....kk.'],
  hourglass: ['kkkkkkkkkk', '.kwwwwwwk.', '.kggggggk.', '..kggggk..', '...kggk...', '...kwgk...', '..kwwgwk..', '.kwwggwwk.', '.kggggggk.', 'kkkkkkkkkk'],
  moon: ['...kkkk...', '..kggkk...', '.kggk.....', 'kggk....w.', 'kggk......', 'kggk...w..', 'kgggk....k', '.kggkkkkgk', '..kgggggk.', '...kkkkk..'],
  butterfly: ['kk......kk', 'kpkk..kkpk', 'kpppkkpppk', 'kpwpkkpwpk', '.kppkkppk.', '..kkkkkk..', '.kvvkkvvk.', '.kvvkkvvk.', '..kk..kk..', '..........'],
  door: ['.kkkkkkkk.', '.knnnnnnk.', '.knwwwwnk.', '.knwccwnk.', '.knwwwwnk.', '.knnnnnnk.', '.knnnnngk.', '.knnnnnnk.', '.knnnnnnk.', 'kkkkkkkkkk'],
  mirror: ['..kkkkkk..', '.kggggggk.', 'kggcccwggk', 'kgcccwccgk', 'kgccwcccgk', 'kggccccggk', '.kggggggk.', '..kkkkkk..', '....kgk...', '...kkkkk..'],
  mask: ['..........', 'kkk....kkk', 'kwwkkkkbbk', 'kwwwwbbbbk', 'kwkkwbkkbk', 'kwwwwbbbbk', 'kwkwwbbkbk', '.kwkkkkbk.', '..kwwbbk..', '...kkkk...'],
  rose: ['...kkkk...', '..krrrrk..', '.krrkkrrk.', '.krkrrkrk.', '.krrkkrrk.', '..krrrrk..', '...kkkk...', '.kk.mk.kk.', '..kmmkmk..', '....mk....'],
};
const CUP = ['..kkkkkkkk..', '..kttttttk..', '..kttttttk..', '..kllllllkkk', '..kllllllk.k', '..kllllllk.k', '..kllllllkkk', '..kllllllk..', '...kllllk...', '.kkkkkkkkkk.'];

function Grid({ rows, pal, size, label }: { rows: string[]; pal: Record<string, string>; size: number; label: string }) {
  const w = Math.max(...rows.map((r) => r.length));
  return (
    <svg width={size} height={(size * rows.length) / w} viewBox={`0 0 ${w} ${rows.length}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      {rows.flatMap((r, y) => [...r].map((c, x) => (pal[c] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={pal[c]} /> : null)))}
    </svg>
  );
}
export const SymbolArt = ({ id, label, size = 40 }: { id: string; label: string; size?: number }) => <Grid rows={SYMBOLS[id] ?? []} pal={PAL} size={size} label={label} />;
export const DrinkArt = ({ color, top, label, size = 48 }: { color: string; top: string; label: string; size?: number }) => <Grid rows={CUP} pal={{ k: '#1b1429', l: color, t: top }} size={size} label={label} />;

/** Pilihan grup (chip). */
export function GroupChips({ groups, value, onPick }: { groups: Group[]; value?: string; onPick: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {groups.map((g) => <button key={g.id} className={`px-btn ${value === g.id ? 'gold' : 'secondary'}`} aria-pressed={value === g.id} onClick={() => onPick(g.id)}>{g.name}</button>)}
    </div>
  );
}
/** Pilihan idol dengan potret. */
export function IdolPick({ idols, value, onPick, sub, testid }: { idols: Idol[]; value?: string; onPick: (id: string) => void; sub?: (i: Idol) => string; testid?: string }) {
  return (
    <div className="flex gap-1 overflow-x-auto pb-1">
      {idols.map((i) => (
        <button key={i.id} aria-pressed={value === i.id} onClick={() => onPick(i.id)} data-testid={testid} className={`flex w-24 shrink-0 flex-col items-center gap-1 border-4 p-1 ${value === i.id ? 'border-gold bg-violet' : 'border-violet bg-night/70'}`}>
          <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={2} />
          <span className="w-full truncate text-center">{i.stage_name}</span>
          {sub && <span className="text-center text-sm leading-tight text-gold">{sub(i)}</span>}
        </button>
      ))}
    </div>
  );
}
export function Empty({ icon, children }: { icon: string; children: React.ReactNode }) {
  return <p className="flex items-center gap-2 bg-night/60 p-3 text-lilac"><PxIcon name={icon} scale={2} /> <span>{children}</span></p>;
}
export type HubProps = { s: GameState };
