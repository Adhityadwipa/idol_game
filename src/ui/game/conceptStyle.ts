import { HAIR_STYLE_IDS, HAIR_STYLES } from '@/sprites/hair';
// Warna & ikon per konsep agar kategori outfit/produksi mudah dikenali.
export const CONCEPT_STYLE: Record<string, { color: string; icon: string }> = {
  'Girl Crush': { color: '#E0475B', icon: 'makeup' },
  'Boy Crush': { color: '#2B5FD9', icon: 'outfit' },
  Fantasy: { color: '#A06CFF', icon: 'star' },
  Fresh: { color: '#5ED6A0', icon: 'mood' },
  Trot: { color: '#FF8C42', icon: 'mic' },
  Elegant: { color: '#D4AF37', icon: 'crown' },
  Classic: { color: '#B39DDB', icon: 'music' },
  Retro: { color: '#FF6FA8', icon: 'disc' },
  Cute: { color: '#FFB3D1', icon: 'heart' },
  Rock: { color: '#4A4458', icon: 'music' },
  Sporty: { color: '#4FA3FF', icon: 'dance-shoe' },
  Pure: { color: '#F4EEFF', icon: 'heart' },
  Dark: { color: '#2E2244', icon: 'star' },
  Y2K: { color: '#BFE8FF', icon: 'camera' },
  'Hip-hop': { color: '#FFC857', icon: 'mic' },
  Dreamy: { color: '#C9B6FF', icon: 'star' },
  Summer: { color: '#FFD166', icon: 'mood' },
  Sexy: { color: '#B0122B', icon: 'makeup' },
  Futuristic: { color: '#9BE7FF', icon: 'settings' },
  Horror: { color: '#3A0F1A', icon: 'alert' },
  Street: { color: '#8A8A9A', icon: 'dance-shoe' },
  Royal: { color: '#8A2BE2', icon: 'crown' },
  Vintage: { color: '#C08A5B', icon: 'disc' },
  Mystic: { color: '#5B2A5E', icon: 'star' },
  Healing: { color: '#A8E6CF', icon: 'heart' },
  Cyberpunk: { color: '#FF3E7F', icon: 'lightstick' },
  Teen: { color: '#FF9CC5', icon: 'music' },
};
export const conceptStyle = (c: string) => CONCEPT_STYLE[c] ?? { color: '#B39DDB', icon: 'star' };

/** Teks gelap/terang otomatis di atas warna konsep. */
export function inkOn(hex: string): string {
  const v = parseInt(hex.slice(1), 16);
  const l = (((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) / 255;
  return l > 0.6 ? '#1B1429' : '#FFFFFF';
}

/** Kategori gaya rambut (untuk tab Rambut). */
/** Kategori dihitung dari bentuk & nama gaya, jadi gaya baru otomatis masuk filter. */
const hairGroup = (id: string): string => {
  const d = HAIR_STYLES[id]!;
  if (/pony|tail|bun|braid|knot|updo|tied/.test(id)) return 'tied';
  if (/mullet|cornrows/.test(id)) return 'textured';
  if (d.back >= 18 || id === 'jellyfish-cut') return 'long';
  return d.texture ? 'textured' : 'short';
};

/** Warna label gaya Cool, Cute, Pure, Sexy (urutan FLAVORS; kontras dengan teks putih). */
export const FLAVOR_BG = ['#2468a8', '#b5357c', '#1c7568', '#a8243c'];
export const HAIR_GROUPS: Record<string, string[]> = { long: [], short: [], tied: [], textured: [] };
for (const id of HAIR_STYLE_IDS) HAIR_GROUPS[hairGroup(id)]!.push(id);
