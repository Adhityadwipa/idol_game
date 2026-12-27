// Menambah rambut baru (HR-286 dst.) ke data/hair.json secara deterministik. Jalankan: node scripts/gen-hair-extra.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../data/hair.json', import.meta.url);
const styles = JSON.parse(readFileSync(new URL('../data/sprite_templates_index.json', import.meta.url), 'utf8')).hair_styles;
const raw = readFileSync(FILE, 'utf8');
const base = JSON.parse(raw).filter((h) => Number(h.id.slice(3)) <= 285);
const known = new Set(base.map((h) => h.sprite.style));

let seed = 20261226;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const title = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const draw = (deck) => deck.splice(Math.floor(rnd() * deck.length), 1)[0];

const NATURAL = [['Natural Black', '#1A1A1A'], ['Choco Brown', '#5B3A29'], ['Dark Brown', '#3B2416'], ['Milk Tea', '#B9977E'], ['Blue Black', '#1C2541'], ['Olive Ash', '#7E8060']];
const DYED = [
  ['Rose Pink', '#F27FA6'], ['Strawberry Blonde', '#E8A27A'], ['Burgundy', '#5E1A2E'], ['Electric Blue', '#2F6BFF'], ['Emerald', '#1F8A5B'], ['Violet', '#6E3FB0'],
  ['Neon Green', '#8FE04A'], ['Orange', '#F0803C'], ['Peach', '#FFB59A'], ['Icy White', '#F3F4F8'], ['Sky Blue', '#8CCBF0'], ['Hot Pink', '#FF4F9A'],
  ['Honey Blonde', '#D8B25C'], ['Lavender', '#B57EDC'], ['Mint', '#98E8C0'], ['Cherry Red', '#9B111E'],
];
const MIXED = [
  ['Black/Pink Money Piece', '#1A1A1A/#F8A8C8@money'], ['Brown/Blonde Money Piece', '#5B3A29/#E8C870@money'], ['Black/Red Money Piece', '#1A1A1A/#D0303C@money'],
  ['Black/Blue Inner', '#1A1A1A/#2F6BFF@inner'], ['Blonde/Pink Inner', '#E8C870/#FF7EB6@inner'], ['Silver/Violet Inner', '#D8DAE4/#6E3FB0@inner'],
  ['Black/White Split', '#1A1A1A/#F3F4F8@split'], ['Pink/Blue Split', '#F8A8C8/#8CCBF0@split'], ['Red/Black Split', '#C0302A/#1A1A1A@split'],
  ['Blonde/Pink Tips', '#E8C870/#FF4F9A@tips'], ['Black/Green Tips', '#1A1A1A/#5FD36A@tips'], ['White/Blue Tips', '#F3F4F8/#4F8FE8@tips'],
  ['Brown/Caramel Highlights', '#5B3A29/#D89A5A@streak'], ['Black/Silver Highlights', '#1A1A1A/#B8BCC8@streak'], ['Blonde/White Highlights', '#D8B25C/#FFF3D0@streak'],
  ['Pink/Lavender Ombre', '#F4A6C6/#8A6BD3'], ['Black/Red Ombre', '#1A1A1A/#C0302A'], ['Navy/Mint Ombre', '#1C2541/#7FE0C8'],
];
// harga & look point mengikuti rentang katalog awal per rarity
const RARITY = { Common: [30, 100, 5, 12], Rare: [150, 450, 12, 20], Epic: [420, 1400, 20, 28], Legendary: [0, 0, 28, 35] };
const extra = [];
const add = (style, [name, color], rarity) => {
  const [p0, p1, l0, l1] = RARITY[rarity];
  extra.push({ id: `HR-${286 + extra.length}`, style: title(style), color: { name, hex: color.split('@')[0] }, rarity, price: int(p0 / 10, p1 / 10) * 10000, look_points: int(l0, l1), sprite: { style, color } });
};
const mixedRarity = () => { const r = rnd(); return r < 0.62 ? 'Rare' : r < 0.93 ? 'Epic' : 'Legendary'; };
for (const style of styles) {
  const mixed = [...MIXED];
  if (known.has(style)) {
    for (let k = 0; k < 2; k++) add(style, draw(mixed), mixedRarity());
    continue;
  }
  const dyed = [...DYED];
  add(style, NATURAL[int(0, NATURAL.length - 1)], 'Common');
  for (const r of ['Common', 'Rare']) add(style, draw(dyed), r);
  for (let k = 0; k < 3; k++) add(style, draw(mixed), mixedRarity());
}
// satu entri per baris, sama seperti format awal
const line = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
writeFileSync(FILE, `[\n${[...base, ...extra].map(line).join(',\n')}\n]${raw.endsWith('\n') ? '\n' : ''}`);
console.log(base.length + extra.length);
