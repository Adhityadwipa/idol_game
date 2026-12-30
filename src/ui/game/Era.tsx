'use client';
// Tampilan identitas era & julukan yang dipakai lintas layar: pita grup, tiket konser, spanduk penonton.
import type { GameState, Group } from '@/engine';
import type { AlbumBox, Era } from '@/engine/brand';
import { ERA_SYMBOLS, eraCss } from '@/sprites/era';
import { useGameT } from './kit';

export function EraSymbol({ id, color = '#1b1429', size = 28 }: { id: string; color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden className="shrink-0">
      {(ERA_SYMBOLS[id] ?? []).flatMap((r, y) => [...r].map((c, x) => (c === '#' ? <rect key={`${x}${y}`} x={x} y={y} width={1} height={1} fill={color} /> : null)))}
    </svg>
  );
}
const Badge = ({ era, size = 28 }: { era: Era; size?: number }) => <span className="flex shrink-0 border-4 border-[#1b1429] bg-white p-1"><EraSymbol id={era.symbol} size={size} /></span>;

export function EraBand({ era, children }: { era: Era; children?: React.ReactNode }) {
  return <div className="flex min-h-14 items-center gap-2 border-4 border-[#1b1429] p-1" style={eraCss(era)} data-testid="era-band"><Badge era={era} />{children && <span className="bg-white px-2 font-bold text-[#1b1429]">{children}</span>}</div>;
}
/** Tiket konser; memakai identitas era bila ada. */
export function TicketArt({ g, venue, price }: { g: Group; venue: string; price: string }) {
  const { t } = useGameT();
  const era = g.era ?? { pattern: 'none', colors: [g.official_colors[0]!, g.official_colors[0]!] as [string, string], symbol: 'star' };
  return (
    <div className="flex border-4 border-[#1b1429]" style={eraCss(era)} data-testid="ticket-art">
      <div className="my-2 ml-2 min-w-0 flex-1 bg-white p-2 text-[#1b1429]">
        <b className="block truncate text-xl leading-tight">{g.name}</b>
        <span className="block truncate">{t(`venue.${venue}`)}</span>
        <b>{price}</b>
      </div>
      <div className="m-2 flex w-16 items-center justify-center border-l-4 border-dashed border-[#1b1429] bg-white"><EraSymbol id={era.symbol} size={40} /></div>
    </div>
  );
}
/** Spanduk penonton dengan julukan idol yang sedang tampil. */
export function NickBanners({ s, ids }: { s: GameState; ids: string[] }) {
  const { t } = useGameT();
  const list = ids.flatMap((id) => (s.idols[id]?.nickname ? [s.idols[id]!] : [])).slice(0, 2);
  if (!list.length) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-12 flex justify-center gap-3" data-testid="nick-banner">
      {list.map((i) => <span key={i.id} className="border-4 border-[#1b1429] bg-[#FFD6E8] px-2 text-lg leading-tight font-bold text-[#a3214f]" style={{ transform: `rotate(${i.id.length % 2 ? -3 : 3}deg)` }}>♥ {t(`nick.${i.nickname!.id}`)}</span>)}
    </div>
  );
}
/** Kotak album; `open` memperlihatkan isinya. */
export function BoxArt({ box, era, label, size = 96, children }: { box: AlbumBox; era?: Era; label?: string; size?: number; children?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-col items-center">
      {children && <div className="flex items-end justify-center gap-1 px-2">{children}</div>}
      <div className="relative border-4 border-[#1b1429]" style={{ width: size, height: size * 0.9, background: box.color, boxShadow: 'inset -8px 0 0 rgba(0,0,0,.18), inset 0 6px 0 rgba(255,255,255,.35)' }}>
        <div className="absolute inset-x-0 top-1/3 h-1/3 border-y-4 border-[#1b1429]" style={era ? eraCss(era, 16) : { background: '#F4EEFF' }} />
        {era && <span className="absolute inset-0 flex items-center justify-center"><Badge era={era} size={size * 0.24} /></span>}
      </div>
      {label && <span className="mt-1 max-w-24 truncate bg-[#1b1429] px-1 text-center text-white">{label}</span>}
    </div>
  );
}
