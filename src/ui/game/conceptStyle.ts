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
};
export const conceptStyle = (c: string) => CONCEPT_STYLE[c] ?? { color: '#B39DDB', icon: 'star' };

/** Teks gelap/terang otomatis di atas warna konsep. */
export function inkOn(hex: string): string {
  const v = parseInt(hex.slice(1), 16);
  const l = (((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) / 255;
  return l > 0.6 ? '#1B1429' : '#FFFFFF';
}

/** Kategori gaya rambut (untuk tab Rambut). */
export const HAIR_GROUPS: Record<string, string[]> = {
  long: ['long-straight', 'long-wavy', 'hime-cut', 'ice-cream-waves', 'middle-part', 'curtain-bangs'],
  short: ['bob', 'lob', 'pixie', 'buzz-cut', 'two-block', 'comma-hair', 'side-part', 'bowl-cut', 'undercut', 'slicked-back'],
  tied: ['high-ponytail', 'low-ponytail', 'twin-tails', 'space-buns', 'half-up-half-down', 'braided-crown', 'messy-bun', 'bubble-ponytail', 'box-braids'],
  textured: ['wolf-cut', 'shag', 'mullet', 'perm-curls', 'afro-puff'],
};
