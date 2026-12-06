# Asset manifest (PNG karakter)

Sumber: `art/incoming/sheet-14.webp` (dari pemilik). Dipotong dengan `scripts/import_sheet.py`
(deteksi sel dari komponen non-hijau, nearest-neighbor, palet ≤32 warna, bingkai 48×64 = 24×32 logis).

| Folder | Isi | Jumlah | Status |
|---|---|---|---|
| `public/sprites/overrides/girl/base` | front, side-right, back, wave | 4 | needs_review |
| `public/sprites/overrides/boy/base` | front, side-right, back, wave | 4 | needs_review |
| `public/sprites/overrides/girl/full` | karakter girl berpakaian lengkap | 18 | needs_review |
| `public/sprites/overrides/boy/full` | karakter boy berpakaian lengkap | 18 | needs_review |

Katalog: `data/outfits_girl.json`, `data/outfits_boy.json` (hanya file yang ada).
Belum diimpor: layer terpisah (rambut, outfit tanpa badan, aksesori, ekspresi) dari sheet 15–18 —
grid-nya tidak seragam dan sebagian berisi warna hijau (perlu latar #FF00FF).
