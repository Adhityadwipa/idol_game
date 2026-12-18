// Karakter kartun SVG (kepala besar, garis tinta tebal, warna datar) dari Appearance idol. Hanya untuk pratinjau.
import type { Appearance } from '@/sprites/character';
import { EYE_COLORS, SKIN_TONES } from '@/sprites/body/head';
import { hashString } from '@/sprites/color';

const INK = '#2A2238';
const SW = 3;
const TOPS = ['#F4F1EA', '#6FBF73', '#F2C94C', '#7DA7E8', '#E86F6F', '#B48AE0', '#3D3D4A', '#F49AC1', '#5FC9C2'];
const BOTTOMS = ['#2F3A5A', '#3D3D4A', '#C9B08A', '#6B4A3A', '#4F7DBF', '#EDEDED'];
const SHOES = ['#FFFFFF', '#2A2238', '#C0392B', '#E8C870', '#5FC9C2'];
export const CARTOON_HAIR = ['bob', 'long', 'pony', 'buns', 'crop', 'curly', 'side', 'beanie', 'twin', 'spiky'] as const;
export type CartoonHair = (typeof CARTOON_HAIR)[number];
export const CARTOON_EYES = ['open', 'sleepy', 'happy', 'sharp'] as const;
export const CARTOON_ACC = ['none', 'glasses', 'shades', 'hoops', 'bow', 'cap', 'bandaid'] as const;

export type CartoonLook = { hair: CartoonHair; eyes: (typeof CARTOON_EYES)[number]; acc: (typeof CARTOON_ACC)[number]; top: string; bottom: string; shoe: string; skirt: boolean };

export function lookFor(seed: string, app: Appearance): CartoonLook {
  const h = hashString(seed);
  const at = (arr: readonly string[], k: number) => arr[Math.floor(h / k) % arr.length]!;
  const girl = ['bob', 'long', 'pony', 'buns', 'twin', 'curly', 'side'] as const;
  const boy = ['crop', 'side', 'spiky', 'curly', 'beanie', 'bob'] as const;
  const pool = app.feminine ? girl : boy;
  return {
    hair: pool[h % pool.length]!,
    eyes: at(CARTOON_EYES, 7) as CartoonLook['eyes'],
    acc: at(CARTOON_ACC, 13) as CartoonLook['acc'],
    top: at(TOPS, 3), bottom: at(BOTTOMS, 5), shoe: at(SHOES, 11),
    skirt: app.feminine && h % 3 === 0,
  };
}

const dark = (hex: string, k = 0.75) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

export function CartoonIdol({ app, look, size = 120 }: { app: Appearance; look: CartoonLook; size?: number }) {
  const skin = SKIN_TONES[app.skin] ?? SKIN_TONES[1];
  const hair = app.hairColor.split('/')[0]!;
  const iris = EYE_COLORS[app.eyeColor]?.hex ?? '#1E1A24';
  const s = { stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const H = look.hair;
  const eye = (cx: number) => (
    <g key={cx}>
      {look.eyes === 'happy' ? (
        <path d={`M${cx - 6} ${62} Q${cx} ${55} ${cx + 6} ${62}`} fill="none" {...s} />
      ) : (
        <>
          <ellipse cx={cx} cy={61} rx={6} ry={look.eyes === 'sharp' ? 5 : 7} fill="#fff" {...s} strokeWidth={2.5} />
          <circle cx={cx + (look.eyes === 'sharp' ? 1 : 0)} cy={62} r={3.6} fill={iris} />
          <circle cx={cx + 1.5} cy={60.5} r={1.2} fill="#fff" />
          {look.eyes === 'sleepy' && <path d={`M${cx - 7} 61 Q${cx} 52 ${cx + 7} 61 L${cx + 7} 53 L${cx - 7} 53 Z`} fill={dark(skin, 0.9)} {...s} strokeWidth={2.5} />}
          {look.eyes === 'sharp' && <path d={`M${cx - 7} 57 L${cx + 7} ${cx < 50 ? 59 : 55}`} {...s} />}
        </>
      )}
    </g>
  );
  return (
    <svg viewBox="0 0 100 160" width={size} height={size * 1.6} role="img" aria-hidden>
      <ellipse cx={50} cy={152} rx={22} ry={4} fill="#0002" />
      {/* rambut belakang */}
      {H === 'long' && <path d="M20 50 Q18 105 28 112 L72 112 Q82 105 80 50 Z" fill={hair} {...s} />}
      {H === 'pony' && <path d="M74 40 Q98 50 88 92 Q84 78 76 70 Z" fill={hair} {...s} />}
      {H === 'twin' && <>{[18, 82].map((x) => <path key={x} d={`M${x} 50 Q${x + (x < 50 ? -10 : 10)} 80 ${x} 104 Q${x + (x < 50 ? 8 : -8)} 82 ${x + (x < 50 ? 6 : -6)} 56 Z`} fill={hair} {...s} />)}</>}
      {H === 'buns' && <>{[26, 74].map((x) => <circle key={x} cx={x} cy={22} r={11} fill={hair} {...s} />)}</>}
      {/* kaki & sepatu */}
      {[42, 58].map((x) => <rect key={x} x={x - 4} y={116} width={8} height={30} rx={3} fill={look.skirt ? skin : look.bottom} {...s} />)}
      {[40, 60].map((x) => <ellipse key={x} cx={x} cy={147} rx={8} ry={5} fill={look.shoe} {...s} />)}
      {/* badan */}
      {[29, 71].map((x) => <rect key={x} x={x - 5} y={90} width={10} height={26} rx={5} fill={look.top} {...s} />)}
      {[29, 71].map((x) => <circle key={x} cx={x} cy={118} r={4.5} fill={skin} {...s} />)}
      <path d={look.skirt ? 'M34 88 L66 88 L68 112 L76 126 L24 126 L32 112 Z' : 'M33 88 L67 88 L69 122 L31 122 Z'} fill={look.top} {...s} />
      {look.skirt && <path d="M32 112 L68 112 L76 126 L24 126 Z" fill={look.bottom} {...s} />}
      {!look.skirt && <path d="M31 112 L69 112 L69 122 L31 122 Z" fill={look.bottom} {...s} />}
      <path d="M44 88 L50 95 L56 88" fill="none" {...s} strokeWidth={2} />
      {/* kepala */}
      <rect x={45} y={80} width={10} height={9} fill={skin} {...s} />
      {[19, 81].map((x) => <ellipse key={x} cx={x} cy={60} rx={5} ry={7} fill={skin} {...s} />)}
      <ellipse cx={50} cy={52} rx={30} ry={31} fill={skin} {...s} />
      {/* rambut depan */}
      {(H === 'bob' || H === 'long' || H === 'twin') && <path d="M18 58 Q14 20 50 18 Q86 20 82 58 Q76 40 64 36 Q52 46 30 40 Q22 46 18 58 Z" fill={hair} {...s} />}
      {(H === 'bob') && <path d="M18 58 Q16 76 26 80 L28 52 Z M82 58 Q84 76 74 80 L72 52 Z" fill={hair} {...s} />}
      {(H === 'pony' || H === 'buns') && <path d="M19 52 Q18 20 50 19 Q82 20 81 52 Q70 32 50 34 Q34 30 19 52 Z" fill={hair} {...s} />}
      {H === 'crop' && <path d="M20 50 Q20 18 50 18 Q80 18 80 50 Q76 34 62 32 L58 40 L52 32 L44 40 L40 32 Q26 34 20 50 Z" fill={hair} {...s} />}
      {H === 'side' && <path d="M19 54 Q16 18 52 18 Q84 20 81 50 Q70 30 46 32 Q30 34 19 54 Z" fill={hair} {...s} />}
      {H === 'spiky' && <path d="M20 50 L16 26 L30 32 L32 12 L44 26 L52 8 L58 26 L70 12 L70 32 L84 26 L80 50 Q66 34 50 36 Q34 34 20 50 Z" fill={hair} {...s} />}
      {H === 'curly' && <g fill={hair} {...s}>{[[22, 46], [26, 30], [38, 21], [50, 18], [62, 21], [74, 30], [78, 46]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={10} />)}</g>}
      {H === 'beanie' && <><path d="M18 50 Q18 14 50 14 Q82 14 82 50 Z" fill={look.top === '#F4F1EA' ? '#6FBF73' : look.top} {...s} /><rect x={16} y={42} width={68} height={10} rx={4} fill={dark(look.top === '#F4F1EA' ? '#6FBF73' : look.top)} {...s} /></>}
      {/* wajah */}
      {[38, 62].map(eye)}
      <path d={look.eyes === 'sharp' ? 'M31 50 L43 52 M57 52 L69 50' : 'M32 50 Q38 47 44 50 M56 50 Q62 47 68 50'} fill="none" stroke={dark(hair, 0.6)} strokeWidth={2.5} strokeLinecap="round" />
      {[30, 70].map((x) => <ellipse key={x} cx={x} cy={71} rx={5} ry={3} fill="#FF7FA8" opacity={0.45} />)}
      <path d={look.eyes === 'sharp' ? 'M45 75 Q51 73 55 76' : 'M44 73 Q50 79 56 73'} fill={look.eyes === 'happy' ? '#C0392B' : 'none'} {...s} strokeWidth={2.5} />
      {/* aksesori */}
      {look.acc === 'glasses' && <g fill="none" {...s} strokeWidth={2.5}><circle cx={38} cy={61} r={9} /><circle cx={62} cy={61} r={9} /><path d="M47 61 L53 61" /></g>}
      {look.acc === 'shades' && <g fill={INK}><path d="M27 55 L49 55 L47 66 Q38 70 29 66 Z M51 55 L73 55 L71 66 Q62 70 53 66 Z" /><rect x={47} y={56} width={6} height={3} /></g>}
      {look.acc === 'hoops' && app.feminine && <g fill="none" stroke="#E8B400" strokeWidth={3}>{[19, 81].map((x) => <circle key={x} cx={x} cy={72} r={5} />)}</g>}
      {look.acc === 'bow' && app.feminine && <path d="M58 22 L70 14 L70 30 Z M82 22 L70 14 L70 30 Z" fill="#FF6FA8" {...s} strokeWidth={2.5} />}
      {look.acc === 'cap' && H !== 'beanie' && <><path d="M20 40 Q22 12 50 12 Q78 12 80 40 Z" fill="#C0392B" {...s} /><path d="M20 40 L4 44 Q4 38 20 36" fill={dark('#C0392B')} {...s} /></>}
      {look.acc === 'bandaid' && <rect x={62} y={70} width={10} height={5} rx={2} fill="#F2C9A0" {...s} strokeWidth={2} transform="rotate(-20 67 72)" />}
    </svg>
  );
}
