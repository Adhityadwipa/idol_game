# Asset manifest (PNG karakter)

Sumber: `art/incoming/sheet-14.webp` (dari pemilik). Dipotong dengan `scripts/import_sheet.py`
(deteksi sel dari komponen non-hijau, nearest-neighbor, palet ≤32 warna, bingkai 48×64 = 24×32 logis).

| Folder | Isi | Jumlah | Status |
|---|---|---|---|
| `public/sprites/overrides/girl/base` | front, side-right, back, front-alt, wave, think (sheet-19) | 6 | needs_review |
| `public/sprites/overrides/girl/expressions` | neutral, happy, surprised, angry, crying, dizzy, sleepy, confused (sheet-19) | 8 | needs_review |
| `public/sprites/overrides/boy/base` | front, side-right, back, front-alt, wave, think (sheet-19) | 6 | needs_review |
| `public/sprites/overrides/boy/expressions` | neutral, happy, surprised, angry, crying, dizzy, sleepy, confused (sheet-19) | 8 | needs_review |
| `public/sprites/overrides/girl/full` | karakter girl berpakaian lengkap | 18 | needs_review |
| `public/sprites/overrides/boy/full` | karakter boy berpakaian lengkap | 18 | needs_review |

Katalog: `data/outfits_girl.json`, `data/outfits_boy.json` (hanya file yang ada).
Belum diimpor: layer terpisah (rambut, outfit tanpa badan, aksesori, ekspresi) dari sheet 15–18 —
grid-nya tidak seragam dan sebagian berisi warna hijau (perlu latar #FF00FF).
| `public/sprites/overrides/girl/hair` | lapisan rambut cewek (sheet-16, lubang wajah) | 7 | needs_review — belum dipakai di game |
| `public/sprites/overrides/boy/hair` | rambut cowok diekstrak dari kepala (sheet-16) | 7 | needs_review — belum dipakai di game |
