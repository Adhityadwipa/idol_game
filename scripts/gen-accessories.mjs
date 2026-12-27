// Menambah aksesori kepala (MK-070 dst.) ke data/makeup.json + indeks overlay, deterministik. Jalankan: node scripts/gen-accessories.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const url = (f) => new URL(`../${f}`, import.meta.url);
const base = JSON.parse(readFileSync(url('data/makeup.json'), 'utf8')).filter((m) => Number(m.id.slice(3)) <= 69);
const COLORS = {
  Headwear: {
    'cat-ears': 'Charcoal White Pink', 'bunny-ears': 'White Pink Charcoal', 'bear-ears': 'Brown Cream Charcoal', 'fox-ears': 'Orange White', 'devil-horns': 'Red Charcoal Purple', halo: 'Gold',
    crown: 'Gold Silver Pink', tiara: 'Silver Gold', beret: 'Red Charcoal Cream', 'bucket-hat': 'Charcoal Sky Lime', 'baseball-cap': 'Charcoal Red Navy White', 'cap-backward': 'Navy Pink Charcoal',
    beanie: 'Charcoal Mint Cream', 'pom-beanie': 'Red Sky Purple', 'cowboy-hat': 'Brown Charcoal Pink', 'witch-hat': 'Purple Charcoal', 'santa-hat': 'Red', 'flower-crown': 'Pink Purple Sky',
    headband: 'Charcoal Pink White', headphones: 'Pink Charcoal Sky', veil: 'Pink Sky', 'party-hat': 'Sky Pink Lime', 'top-hat': 'Charcoal Purple', 'sailor-hat': 'Navy Sky Red', 'sun-visor': 'White Pink Mint',
    antlers: 'Brown Gold', 'frog-hat': 'Lime', 'graduation-cap': 'Charcoal Navy', bandana: 'Red Charcoal Sky',
  },
  Eyewear: {
    'round-glasses': 'Gold Charcoal Red', 'square-glasses': 'Charcoal Brown', 'half-rim': 'Charcoal Silver', sunglasses: 'Charcoal Red Purple', 'heart-glasses': 'Pink Red Purple', 'star-glasses': 'Gold Pink Sky',
    'cyber-visor': 'Sky Pink Lime', eyepatch: 'White Charcoal', 'face-mask': 'White Charcoal Pink', monocle: 'Gold',
  },
  Hairpin: {
    'side-ribbon': 'Red Pink Charcoal White', 'big-bow': 'Pink Red Charcoal White', 'star-clip': 'Gold Pink Sky', 'heart-clip': 'Red Pink', 'flower-clip': 'White Pink Purple', 'butterfly-clip': 'Sky Purple Pink',
    'pearl-pins': 'Silver Gold', 'cherry-tie': 'Red Pink', sprout: 'Lime', feather: 'Red White Sky',
  },
};
const PRICE = { Headwear: 90, Eyewear: 60, Hairpin: 40 };
const LUXE = { Gold: 60, Silver: 40 };
const title = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const extra = Object.entries(COLORS).flatMap(([type, items]) =>
  Object.entries(items).flatMap(([id, colors], k) =>
    colors.split(' ').map((c) => ({ type, style: title(id), color_label: c, price: (PRICE[type] + (k % 5) * 20 + (LUXE[c] ?? 0)) * 1000, sprite: { overlay: `acc-${id}`, color_label: c } })),
  ),
).map((m, k) => ({ id: `MK-${String(70 + k).padStart(3, '0')}`, ...m }));
const line = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
writeFileSync(url('data/makeup.json'), `[\n${[...base, ...extra].map(line).join(',\n')}\n]`);
const idxFile = url('data/sprite_templates_index.json');
const idx = JSON.parse(readFileSync(idxFile, 'utf8'));
idx.makeup_overlays = [...idx.makeup_overlays.filter((o) => !o.startsWith('acc-')), ...new Set(extra.map((m) => m.sprite.overlay))];
writeFileSync(idxFile, JSON.stringify(idx, null, 1));
console.log(extra.length, new Set(extra.map((m) => m.sprite.overlay)).size);
