// Menambah outfit baru (OF-1001 dst.) ke data/outfits.json secara deterministik.
// Memakai potongan sprite yang sudah ada + palet warna baru. Jalankan: node scripts/gen-outfits-extra.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../data/outfits.json', import.meta.url);
const all = JSON.parse(readFileSync(FILE, 'utf8'));
const base = all.filter((o) => Number(o.id.slice(3, 7)) <= 1000);
const COUNT = 600;

let seed = 20261201;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const title = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const uniq = (f, arr = base) => [...new Set(arr.map(f))];

const NEW_PALETTES = [
  ['Peach Fuzz', '#FFBE98', '#FFF4EC'], ['Matcha', '#9DBF7A', '#F3F1E0'], ['Ocean Teal', '#1C8C8C', '#E6FAF7'],
  ['Lavender Haze', '#B9A6E8', '#FFFFFF'], ['Cyber Lime', '#C6FF3D', '#1A1A1A'], ['Rose Gold', '#E8B4A0', '#7A4E45'],
  ['Blood Orange', '#E5482F', '#2A1510'], ['Ice Blue', '#BFE6FF', '#5A86A8'], ['Butter Yellow', '#FBE7A1', '#8A6E2F'],
  ['Plum Night', '#5B2A5E', '#E7C6EA'], ['Sakura', '#FFC9DA', '#C24B76'], ['Forest', '#2F5D3A', '#D8C7A0'],
  ['Electric Violet', '#8A2BE2', '#00E5FF'], ['Sand Dune', '#D8C3A5', '#6B5843'], ['Tangerine', '#FF9F1C', '#FFFFFF'],
  ['Steel Blue', '#4682B4', '#D9E3EC'], ['Bubblegum', '#FF8AC8', '#8AE8FF'], ['Mocha', '#7B5A49', '#E9DCC9'],
  ['Crimson Gold', '#B0122B', '#E8C15A'], ['Aqua Pop', '#38E8D0', '#FF5FA2'], ['Graphite', '#3A3D42', '#E04848'],
  ['Moonlight', '#E8ECF5', '#8D93B3'], ['Sunflower', '#FFCC1F', '#3D2A12'], ['Berry Milk', '#E58BB3', '#FFF0F6'],
];
const palettes = [...uniq((o) => JSON.stringify([o.palette.name, ...o.palette.hex])).map((x) => JSON.parse(x)), ...NEW_PALETTES];
const materials = uniq((o) => o.material);
const motifs = uniq((o) => o.motif);
const concepts = uniq((o) => o.concept);
const usages = uniq((o) => o.usage).filter((u) => u !== 'Seasonal');
const seasons = uniq((o) => o.season).filter(Boolean);
const pieces = {};
for (const o of base) {
  const p = (pieces[o.silhouette] ??= { top: new Set(), bottom: new Set(), shoes: new Set(), accessory: new Map() });
  p.top.add(o.sprite.top); p.bottom.add(o.sprite.bottom); p.shoes.add(o.sprite.shoes); p.accessory.set(o.sprite.accessory, o.pieces.accessory);
}
const IDX = JSON.parse(readFileSync(new URL('../data/sprite_templates_index.json', import.meta.url), 'utf8'));
const renderOf = (m) => (IDX.motifs_pattern.includes(m.toLowerCase().replace(/ /g, '-')) ? 'pattern' : 'trim');
const USAGE_CODE = { Concert: 'CON', Fansign: 'FAN', Stage: 'STG', Seasonal: 'SEA', Photoshoot: 'PHO', Variety: 'VAR', 'Music Video': '-MV', 'Award Ceremony': 'AWD', 'Airport Fashion': 'AIR', Practice: 'PRC' };
const RARITY = [['Common', 0.42], ['Rare', 0.32], ['Epic', 0.18], ['Legendary', 0.08]];
const BONUS = { Common: [5, 12, 3, 10], Rare: [12, 20, 11, 19], Epic: [20, 26, 15, 27], Legendary: [30, 36, 22, 34] };
const PRICE = { Common: [5, 20, 10_000], Rare: [31, 90, 10_000], Epic: [101, 299, 10_000] };

const seen = new Set(base.map((o) => JSON.stringify(o.sprite)));
const extra = [];
function gen(n0, count, topsOf, bottomsOf) {
const start = extra.length;
for (let n = n0; extra.length - start < count; n++) {
  const sil = pick(['feminine', 'masculine', 'unisex', 'feminine', 'masculine']);
  const p = pieces[sil];
  const [pname, primary, secondary] = pick(palettes);
  const material = pick(materials);
  const motif = pick(motifs);
  const seasonal = rnd() < 0.1;
  const usage = seasonal ? 'Seasonal' : pick(usages);
  const season = seasonal ? pick(seasons) : null;
  const concept = pick(concepts);
  let r = rnd(), rarity = 'Common';
  for (const [k, w] of RARITY) { if (r < w) { rarity = k; break; } r -= w; }
  const acc = pick([...p.accessory.keys()]);
  const sprite = { top: pick(topsOf(sil, p)), bottom: pick(bottomsOf(sil, p)), shoes: pick([...p.shoes]), accessory: acc, primary, secondary, material: material.toLowerCase().replace(/ /g, '-'), motif: motif.toLowerCase().replace(/ /g, '-'), motif_render: renderOf(motif) };
  const key = JSON.stringify(sprite);
  if (seen.has(key)) continue;
  seen.add(key);
  // Legendary & sebagian Epic baru hanya dari gacha; sisanya dijual di toko
  const unlock = rarity === 'Legendary' || (rarity === 'Epic' && rnd() < 0.5) ? 'gacha' : 'shop';
  const [c0, c1, l0, l1] = BONUS[rarity];
  const pr = PRICE[rarity];
  const id = `OF-${String(n).padStart(4, '0')}-${USAGE_CODE[usage]}`;
  extra.push({
    id,
    name: `${pname} ${motif} ${material}${season ? ` ${season}` : ''} (${concept})`,
    concept, usage, season,
    palette: { name: pname, hex: [primary, secondary] },
    material, motif, silhouette: sil,
    pieces: { top: `${material} ${title(sprite.top)}`, bottom: title(sprite.bottom), shoes: title(sprite.shoes), accessory: p.accessory.get(acc) },
    rarity,
    price: unlock === 'shop' && pr ? int(pr[0], pr[1]) * pr[2] : 0,
    unlock,
    bonus: { concept_points: int(c0, c1), look_points: int(l0, l1) },
    sprite,
  });
}
}
gen(1001, COUNT, (_s, p) => [...p.top], (_s, p) => [...p.bottom]);
// v3: potongan baru per lini (cewek/cowok/unisex) — atasan selalu memakai atasan atau bawahan baru bawahan dari potongan baru
const NEW = {
  feminine: { top: ['sailor-blouse', 'tube-top', 'peplum-top', 'cami-top', 'tweed-jacket', 'cropped-knit', 'puffer-jacket', 'flannel-shirt'], bottom: ['tiered-skirt', 'pencil-skirt', 'bubble-skirt', 'denim-mini-skirt', 'plaid-skirt', 'wide-cargo-pants', 'cropped-trousers'] },
  masculine: { top: ['oversized-tee', 'mandarin-shirt', 'military-jacket', 'tank-top', 'suit-vest', 'school-blazer', 'puffer-jacket', 'flannel-shirt'], bottom: ['slim-chinos', 'carpenter-pants', 'tapered-slacks', 'sweatpants', 'denim-shorts', 'wide-cargo-pants', 'cropped-trousers'] },
  unisex: { top: ['puffer-jacket', 'flannel-shirt', 'oversized-tee', 'cropped-knit', 'military-jacket'], bottom: ['wide-cargo-pants', 'cropped-trousers', 'sweatpants', 'carpenter-pants'] },
};
gen(1601, 400, (s) => NEW[s].top, (s) => NEW[s].bottom);
// format sama dengan file asli: satu item per baris, gaya json.dumps Python
const line = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/,(?=[\[{"#\d-])/g, ', ').replace(/, ,/g, ',,');
writeFileSync(FILE, '[\n' + [...base, ...extra].map(line).join(',\n') + '\n]\n');
console.log(`outfits: ${base.length} + ${extra.length} = ${base.length + extra.length}`);
