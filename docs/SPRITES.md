# Panduan sprite & override PNG

Semua sprite dibuat oleh kode, tetapi setiap sprite bisa diganti dengan gambar buatanmu (misalnya dari Aseprite) tanpa mengubah kode.

## Cara mengganti sprite
1. Simpan PNG di `public/sprites/overrides/` dengan nama `{id}.png`.
2. Jalankan ulang `pnpm dev` (daftar override dibuat otomatis saat start).
3. Buka `/dev/sprites`: sprite yang di-override diberi label "override PNG".

Pakai latar transparan dan warna penuh (tanpa anti-aliasing).

## Format per jenis

| Jenis | Nama file (id) | Ukuran | Susunan frame |
| --- | --- | --- | --- |
| Emote | `emote-heart.png`, `emote-zzz.png`, … | 8 × 8 per frame | frame ke samping (kiri → kanan) |
| Ikon UI | `icon-money.png`, `icon-trophy.png`, … | 16 × 16 | 1 frame |
| Rambut | `hair-wolf-cut-front.png` dan `hair-wolf-cut-back.png` | 24 × 32 | 1 frame; titik (12,15) = bawah dagu (anchor kepala) |
| Atasan | `top-crop-jacket.png` | sel 24 × 32 | baris = animasi, kolom = frame (lihat urutan di bawah) |
| Bawahan | `bottom-pleated-mini-skirt.png` | sel 24 × 32 | sama |
| Sepatu | `shoes-platform-boots.png` | sel 24 × 32 | sama |
| Aksesori | `accessory-choker.png` | sel 24 × 32 | sama |

Daftar lengkap id ada di `data/sprite_templates_index.json`.

### Urutan baris animasi untuk pakaian
1 `idle` (2 frame) · 2 `walk` (4) · 3 `sing` (2) · 4 `rap` (4) · 5 `workout` (4) · 6 `sit` (2) · 7 `eat` (2) · 8 `sleep` (2) · 9 `wave` (3) · 10 `celebrate` (4) · 11 `sad` (2) · 12–16 `dance-1` … `dance-5` (8 frame masing-masing).

Lebar sheet pakaian = 8 kolom × 24 px = 192 px, tinggi = 16 baris × 32 px = 512 px. Bila sheet hanya berisi 1 baris, baris itu dipakai untuk semua animasi (cocok untuk mencoba cepat). Gambar pakaian saja, tanpa tubuh: layer ini ditempel di atas tubuh prosedural. Gunakan `/dev/sprites` sebagai referensi posisi tubuh di tiap frame.

## Koordinat tubuh (frame 24 × 32)
- Anchor kaki: (12, 31). Kaki menapak di baris 29–30, bayangan di baris 31.
- Tinggi pendek/sedang/tinggi menggeser tubuh atas 0/1/2 px ke atas.
- Tabel anchor tiap frame: `src/sprites/body/anchors.ts`.
