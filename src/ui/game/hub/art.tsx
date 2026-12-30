'use client';
// Gambar pixel kecil untuk Dunia Idol: simbol cerita MV, minuman kafe, dan pilihan bersama.
import type { GameState, Group, Idol } from '@/engine';
import { outfits } from '@/data/catalog';
import type { OutfitSprite } from '@/data/schemas';
import { POSTER_LOOKS, type Poster } from '@/engine/craft';
import { members } from '@/engine/group';
import type { Appearance } from '@/sprites/character';
import { outfitSprite } from '@/engine/style';
import { IdolSprite, Portrait, PxIcon, useGameT } from '../kit';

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

export function Grid({ rows, pal, size, label }: { rows: string[]; pal: Record<string, string>; size: number; label: string }) {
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

const ART: Record<string, string[]> = {
  b_photobook: ['kkkkkkkkkk', 'kppppppppk', 'kpwwwwwwpk', 'kpwccccwpk', 'kpwcnncwpk', 'kpwcvvcwpk', 'kpwwwwwwpk', 'kppppppppk', 'kpggggggpk', 'kppppppppk', 'kkkkkkkkkk'],
  b_cards: ['..kkkkkkk.', '..kbbbbbk.', 'kkkkkkkbk.', 'kwwwwwkbk.', 'kwppnwkbk.', 'kwpnnwkbk.', 'kwpvvwkbk.', 'kwgggwkbk.', 'kwwwwwkkk.', 'kkkkkkk...'],
  b_poster: ['kk......kk', 'kvkkkkkkvk', 'kvvvvvvvvk', 'kvvvggvvvk', 'kvvggggvvk', 'kvvvggvvvk', 'kvvvvvvvvk', 'kvwwwwwwvk', 'kvvvvvvvvk', 'kkkkkkkkkk'],
  p_shelf: ['kkkkkkkkkkkk', 'knnnnnnnnnnk', 'knppkbbkggnk', 'knppkbbkggnk', 'knnnnnnnnnnk', 'knmmkrrkppnk', 'knmmkrrkppnk', 'knnnnnnnnnnk', 'knbbkggkmmnk', 'knbbkggkmmnk', 'knnnnnnnnnnk', 'kk........kk'],
  p_cash: ['............', '...kkkkkk...', '...kccccck..', '...kccccck..', '...kkkkkkk..', '..kssssssk..', '.kkkkkkkkkk.', '.krrrrrrrrk.', '.krwwwwwwrk.', '.krwwggwwrk.', '.krrrrrrrrk.', '.kkkkkkkkkk.'],
  p_photo: ['.kkkkkkkkkk.', '.kppppppppk.', '.kpwppppwpk.', '.kwwwppwwwk.', '.kpwppppwpk.', '.kpppggpppk.', '.kppggggppk.', '.kpppggpppk.', '.kppppppppk.', '.kkkkkkkkkk.', '..k......k..', '.kk......kk.'],
  h_plant: ['...m..m...', '.mm.mm.mm.', '..mmmmmm..', '.mmmmmmmm.', '...mmmm...', '....nn....', '..kkkkkk..', '..krrrrk..', '...krrk...', '...kkkk...'],
  h_bottle: ['...kkk....', '...kbk....', '..kkkkk...', '..kccck...', '..kcwck...', '..kbbbk...', '..kbbbk...', '..kcwck...', '..kccck...', '..kkkkk...'],
  h_snack: ['.k.kkkk.k.', '.kkrrrrkk.', '..krrrrk..', '..kwwwwk..', '..kwggwk..', '..kwggwk..', '..kwwwwk..', '..krrrrk..', '.kkrrrrkk.', '.k.kkkk.k.'],
  h_towel: ['nnnnnnnnnn', 'n.wwwwww.n', '..wwwwww..', '..wccccw..', '..wwwwww..', '..wwwwww..', '..wccccw..', '..wwwwww..', '..w.ww.w..', '..........'],
  h_lamp: ['...kkkk...', '..kggggk..', '.kggwwggk.', '.kggggggk.', 'kkkkkkkkkk', '....kk....', '....kk....', '....kk....', '...kkkk...', '..kkkkkk..'],
  h_cloth: ['...kkkk...', '..kvvvvk..', '.kvvvvvvk.', '.kvpvvpvk.', 'kvvvvvvvvk', 'kvpvvvvpvk', 'kvvvvvvvvk', 'kvvpvvpvvk', 'kvkvvkvvkk', 'kk.kk.kk.k'],
  f_kimbap: ['............', '..kkk..kkk..', '.kwwwkkwwwk.', '.kwrgkkwrgk.', '.kwmnkkwmnk.', '.kwwwkkwwwk.', '..kkk..kkk..', '..kkk..kkk..', '.kwwwkkwwwk.', '.kwrgkkwrgk.', '.kwwwkkwwwk.', '..kkk..kkk..'],
  f_onigiri: ['....kkkk....', '...kwwwwk...', '..kwwwwwwk..', '..kwwrrwwk..', '.kwwwrrwwwk.', '.kwwwwwwwwk.', 'kwwkkkkkkwwk', 'kwwkkkkkkwwk', 'kwwkkkkkkwwk', '.kkkkkkkkkk.'],
  f_bowl: ['...s..s.....', '..s..s..s...', '...s..s..s..', 'kkkkkkkkkkkk', 'kggrggmggrgk', 'kwggggggggwk', '.kwwwwwwwwk.', '.kwrwrwrwwk.', '..kwwwwwwk..', '...kkkkkk...'],
  f_dumpling: ['............', '....kkkk....', '..kkwwwwkk..', '.kwswswswwk.', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', '.kwwwwwwwwk.', 'kkkkkkkkkkkk', 'knnnnnnnnnnk', 'kkkkkkkkkkkk'],
  f_plate: ['............', '...nn..nn...', '..nrnnnnrn..', '..nnrnnrnn..', '.mnnnnnnnnm.', 'kkkkkkkkkkkk', 'kwwwwwwwwwwk', '.kwwwwwwwwk.', '..kkkkkkkk..'],
  f_skewer: ['.g......g...', '.kk....kk...', 'knnk..knnk..', 'knrk..knrk..', '.kk....kk...', 'knnk..knnk..', 'knrk..knrk..', '.kk....kk...', '.g......g...', '.g......g...'],
  f_cookie: ['...kkkkkk...', '..knnnnnnk..', '.knnknnnnnk.', 'knnnnnnknnnk', 'knknnnnnnnnk', 'knnnnknnnknk', 'knnnnnnnnnnk', '.knnknnnknk.', '..knnnnnnk..', '...kkkkkk...'],
  f_bread: ['...kkkkkk...', '..knnnnnnk..', '.knggnggnnk.', 'knnnnnnnnnnk', 'kngngngngnnk', 'knnnnnnnnnnk', '.kkkkkkkkkk.'],
  parcel: ['kkkkkkkkkkkk', 'knnnnggnnnnk', 'knnnnggnnnnk', 'knnnnggnnnnk', 'kggggggggggk', 'knnnnggnnnnk', 'knwwwggnnnnk', 'knwkwggnnnnk', 'knwwwggnnnnk', 'kkkkkkkkkkkk'],
  phone: ['kkkkkkkk', 'kbbbbbbk', 'kbccccbk', 'kbccccbk', 'kbccccbk', 'kbccccbk', 'kbccccbk', 'kbbrrbbk', 'kkkkkkkk'],
  capsule: ['...ssssss...', '..swwwwwws..', '.swwwwwwwws.', '.ssssssssss.', '.spppppppps.', '.spppggppps.', '.spppggppps.', '..spppppps..', '...ssssss...'],
  ghost: ['...wwww...', '..wwwwww..', '.wwkwwkww.', '.wwkwwkww.', '.wwwwwwww.', '.wwwkkwww.', '.wwwwwwww.', '.wwwwwwww.', '.w.ww.ww..'],
  table: ['wwwwwwwwwwwwwwwwwwww', 'nnnnnnnnnnnnnnnnnnnn', '.n................n.', '.n................n.'],
  lantern: ['...kk...', '..rrrr..', '.rrggrr.', '.rrggrr.', '.rrggrr.', '..rrrr..', '...kk...', '...gg...'],
  mic: ['..kkkk..', '.kwsssk.', '.kssssk.', '.kssssk.', '.krrrrk.', '..kkkk..', '...ss...', '...ss...', '...ss...', '.kkkkkk.'],
  cassette: ['kkkkkkkkkkkk', 'kwwwwwwwwwwk', 'kwppppppppwk', 'kwwwwwwwwwwk', 'kwkkwwwwkkwk', 'kwkkwsswkkwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk'],
  bench: ['nnnnnnnnnnnnnn', 'nwwwwwggwwwwwn', 'nnnnnnnnnnnnnn', '.k..........k.', 'nnnnnnnnnnnnnn', '.k..........k.', '.k..........k.'],
  statue: ['....gggg....', '...gggggg...', '...gkggkg...', '...gggggg...', '....gggg....', '..gggggggg..', '.gg.gggg.gg.', '.gg.gggg.gg.', '....gggg....', '....g..g....', '....g..g....', '...gg..gg...', 'ssssssssssss', 'sswwwwwwwwss', 'ssssssssssss'],
  sign: ['mmmmmmmmmmmmmm', 'mwwwwwwwwwwwwm', 'mwggwwwwwwggwm', 'mwwwwwwwwwwwwm', 'mmmmmmmmmmmmmm', '......kk......', '......kk......', '......kk......', '......kk......', '......kk......', '......kk......', '......kk......'],
  shop: ['rwrwrwrwrwrwrw', 'rwrwrwrwrwrwrw', 'nnnnnnnnnnnnnn', 'nccccnnnnccccn', 'nccccnggnccccn', 'nccccnggnccccn', 'nnnnnnggnnnnnn', 'nnnnnnggnnnnnn'],
};
const TREE = ['....t....', '...ttt...', '..ttttt..', '.ttttttt.', '.ttttttt.', 'ttttttttt', '.ttttttt.', '...ttt...', '....n....', '....n....', '....n....'];
export const PixelArt = ({ id, label, size }: { id: string; label: string; size: number }) => <Grid rows={ART[id] ?? []} pal={PAL} size={size} label={label} />;
export const TreeArt = ({ color, size = 60 }: { color: string; size?: number }) => <Grid rows={TREE} pal={{ t: color, n: '#6B4630' }} size={size} label="" />;

let byId: Map<string, OutfitSprite> | null = null;
export const spriteById = (id?: string): OutfitSprite | null => (id ? ((byId ??= new Map(outfits().map((o) => [o.id, o.sprite]))).get(id) ?? null) : null);

/** Poster konser rancangan pemain. */
export function PosterArt({ s, g, p, w = 220 }: { s: GameState; g: Group; p: Pick<Poster, 'look' | 'layout' | 'tag' | 'star'>; w?: number }) {
  const { t } = useGameT();
  const l = POSTER_LOOKS.find((x) => x.id === p.look) ?? POSTER_LOOKS[0]!;
  const ms = members(s, g);
  const star = ms.find((m) => m.id === p.star) ?? ms[0];
  const solo = p.layout === 'solo';
  const cast = solo ? (star ? [star] : []) : ms.slice(0, p.layout === 'side' ? 4 : 5);
  // sprite selebar 24 px dengan tepi kosong 8 px: satu baris selalu muat di lebar poster
  const k = solo ? w / 40 : p.layout === 'side' ? w / 74 : (0.78 * w) / Math.max(48, 16 * cast.length + 8);
  const title = (
    <div className="relative z-10 w-full text-center" style={{ color: l.ink, textShadow: `${w / 110}px ${w / 110}px 0 rgba(0,0,0,.55)` }}>
      <b className="block leading-none break-words" style={{ fontSize: Math.min(w * 0.2, (w * 1.5) / Math.max(4, g.name.length)) }}>{g.name}</b>
      <span className="block leading-tight" style={{ fontSize: Math.max(12, w * 0.075) }}>{t(`pst.g.${p.tag}`)}</span>
    </div>
  );
  return (
    <div className="relative flex shrink-0 flex-col justify-between overflow-hidden border-4 border-[#1b1429]" style={{ width: w, height: w * 1.4, background: `linear-gradient(${l.from}, ${l.to})`, padding: w * 0.05 }} data-testid="poster-art">
      <div className="absolute inset-x-0 bottom-0 h-1/4" style={{ background: 'rgba(27,20,41,.28)' }} />
      {p.layout !== 'bottom' && title}
      <div className="mx-auto flex flex-wrap items-end justify-center" style={{ maxWidth: p.layout === 'side' ? k * 50 : undefined }}>
        {cast.map((m, n) => <div key={m.id} style={{ marginLeft: n && !solo && p.layout !== 'side' ? -8 * k : 0 }}><IdolSprite app={m.appearance} outfit={outfitSprite(m, 'stage')} anim={n % 2 ? 'wave' : 'idle'} scale={k} title={m.stage_name} /></div>)}
      </div>
      {p.layout === 'bottom' && title}
    </div>
  );
}

/** Kartu foto koleksi: bingkai emas untuk versi langka, siluet bila belum punya. */
export function CardArt({ name, group, color, app, outfit, look, rare, count = 1, rareLabel }: { name: string; group: string; color: string; app: Appearance; outfit?: string; /** Racikan atelier. */ look?: OutfitSprite; rare: boolean; count?: number; rareLabel: string }) {
  return (
    <div className={`relative flex w-full flex-col items-center border-4 ${rare ? 'border-gold' : 'border-snow'} ${count ? '' : 'opacity-60'}`} style={{ background: rare ? `linear-gradient(135deg, #FFF3C4, ${color} 45%, #9BE7FF)` : color }}>
      <div style={count ? undefined : { filter: 'brightness(0)' }}><Portrait app={app} outfit={look ?? spriteById(outfit)} scale={2} bg={rare ? '#5B3FA0' : '#3A2D55'} title={count ? name : ''} /></div>
      <span className="w-full truncate bg-[#1b1429] px-1 text-center text-snow">{count ? name : '???'}</span>
      <span className="w-full truncate bg-[#1b1429] px-1 text-center text-sm text-lilac">{rare ? rareLabel : group}</span>
      {count > 1 && <b className="absolute top-0 right-0 bg-gold px-1 text-night">×{count}</b>}
    </div>
  );
}
/** Panggung kecil dengan latar gradasi untuk adegan sprite. */
export const Room = ({ bg, children, className = 'h-44' }: { bg: string; children: React.ReactNode; className?: string }) => <div className={`relative flex items-end justify-center gap-1 overflow-hidden border-4 border-night ${className}`} style={{ background: bg }}>{children}</div>;
