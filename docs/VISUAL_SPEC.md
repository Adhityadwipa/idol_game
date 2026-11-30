# VISUAL_SPEC — Pixel Art K-Agency Story

Dokumen ini wajib dibaca sebelum membuat apa pun yang tampil di layar. Game ini adalah **game pixel art yang penuh visual**: idol berjalan di gedung agensi, latihan menari, tampil di panggung, konser dengan lightstick. Game ini bukan game teks/menu saja. Setiap fitur di `SPEC.md` harus punya representasi visual pixel.

---

## 1. Arah seni

- Gaya: pixel art 2D, karakter chibi, warna cerah dan hangat, outline gelap lembut (bukan hitam murni).
- Referensi suasana: game manajemen pixel seperti Monthly Idol/Monthly Entertainment dan game simulasi Kairosoft. **Jangan** menyalin aset, layout, atau karakter mereka; buat semuanya orisinal.
- Tampilan utama: **gedung agensi potongan samping (side-view cross-section)**. Tiap lantai berisi ruangan, dan idol berjalan bebas di dalamnya.
- Semua nama, logo, dan wajah fiktif.

## 2. Resolusi & rendering

| Item | Nilai |
| --- | --- |
| Resolusi internal kanvas game | 480 × 270 px (16:9) |
| Skala | Integer saja (×2, ×3, ×4…) sesuai lebar layar; sisa ruang = letterbox berwarna UI |
| Mode HP (portrait) | Kanvas 270 × 480; adegan gedung menjadi scroll vertikal |
| Filter | Nearest-neighbor (tidak boleh blur). CSS `image-rendering: pixelated` + scale mode "nearest" di PixiJS |
| Renderer | PixiJS v8 untuk semua adegan; HTML/CSS untuk panel UI, teks, dan form |
| FPS | 60 fps, animasi sprite 6–10 fps |
| Teks | **Tidak** di-bake ke kanvas kecuali angka popup/label kecil dekoratif. Teks utama = HTML (mudah dibaca, bisa diterjemahkan, bisa diperbesar). Solusi keluhan font kecil di MI1/MI2 |

## 3. Pipeline sprite prosedural (tanpa aset eksternal di awal)

Agar game langsung punya visual tanpa menunggu artist, **semua sprite digambar oleh kode** dari *template* berbentuk grid karakter + palet warna, lalu di-cache menjadi texture.

### 3.1 Format template
```ts
// src/sprites/templates/emotes/heart.ts
export const heart: SpriteTemplate = {
  id: 'emote-heart', w: 7, h: 6, anchor: [3, 5],
  frames: [[
    '.oo.oo.',
    'oppopPo',
    'oppppPo',
    '.opppo.',
    '..opo..',
    '...o...',
  ]],
};
```
Kunci karakter:

| Char | Arti | Sumber warna |
| --- | --- | --- |
| `.` | transparan | — |
| `o` | outline | warna utama digelapkan 55% (atau `#2B1E2F` untuk kulit/rambut) |
| `p` / `P` / `h` | primary / bayangan / highlight | `palette.hex[0]`; bayangan = gelap 20%; highlight = terang 25% |
| `s` / `S` | secondary / bayangan | `palette.hex[1]` |
| `k` / `K` | kulit / bayangan kulit | warna kulit idol |
| `r` / `R` | rambut / bayangan rambut | warna rambut |
| `e` | mata | warna mata |
| `w` | putih | `#FFFFFF` |
| `a` | aksen (logam/emas) | `#D4AF37` atau dari data |
| `x` | titik pola | warna pola (lihat 3.4) |

- Fungsi `renderTemplate(template, colors, frameIndex) → Texture` di `src/sprites/render.ts`. Hasil di-cache dengan kunci `(templateId, colorsHash, frame)`.
- **Override oleh artist:** bila ada file `public/sprites/overrides/{templateId}.png` (sprite sheet dengan ukuran yang sama), pakai file itu, bukan template prosedural. Dengan begitu pemilik proyek (desainer grafis) bisa mengganti sprite satu per satu dengan buatan Aseprite tanpa mengubah kode.

### 3.2 Karakter (paper-doll berlapis)
- Ukuran frame karakter: **24 × 32 px**, anchor di tengah bawah (12, 31).
- Tinggi badan: pendek/sedang/tinggi = offset tubuh 0/1/2 px (frame tetap 24 × 32).
- Urutan lapisan (bawah → atas):
  1. bayangan elips
  2. rambut belakang
  3. tubuh (kulit)
  4. bawahan
  5. sepatu
  6. atasan
  7. aksesori leher/badan
  8. kepala (kulit)
  9. mata
  10. makeup (eye, cheek, lip)
  11. alis
  12. rambut depan
  13. aksesori kepala
  14. emote bubble (di atas kepala, bukan bagian sprite)
- **Anchor per frame:** setiap frame animasi tubuh punya tabel offset `{head, torso, hips, footL, footR, handL, handR}`. Template pakaian digambar relatif ke anchor ini, sehingga satu template baju otomatis mengikuti semua animasi. Simpan di `src/sprites/body/anchors.ts`.
- Arah: depan dan samping (kiri = mirror kanan). Belakang opsional setelah MVP.
- Warna kulit (8): `#FFE0C7`, `#F6CBA6`, `#E8B48A`, `#D19A6A`, `#B07A4F`, `#8D5A3B`, `#6B4129`, `#4A2C1C`.
- Bentuk mata (8 template) dan warna mata (hitam, coklat tua, coklat, abu, biru gelap, hijau gelap).

### 3.3 Animasi wajib
| Animasi | Frame | FPS | Dipakai di |
| --- | --- | --- | --- |
| idle | 2 | 2 | Semua adegan |
| walk | 4 | 8 | Gedung agensi, kota |
| dance-1 … dance-5 | 8 tiap koreo (5 tingkat kesulitan) | 8–10 | Ruang dance, panggung |
| sing | 2 | 4 | Ruang vokal, studio, panggung |
| rap | 4 | 8 | Ruang rap, panggung |
| workout | 4 | 6 | Gym |
| sit / eat / sleep | 2 | 2 | Kantin, asrama |
| wave | 3 | 6 | Fansign, bandara, encore |
| celebrate | 4 | 8 | Menang trofi |
| sad / stressed | 2 | 2 | Stres > 70, hasil buruk |
| injured | idle + overlay perban | — | Cedera |

Emote bubble 8 × 8: hati, keringat, marah, zzz, not musik, bintang, `!`, `?`, petir (konflik), awan hujan (sedih).

### 3.4 Pakaian dari data
Setiap outfit di `data/outfits.json` punya field `sprite`:
```json
"sprite": {"top":"crop-jacket","bottom":"pleated-mini-skirt","shoes":"platform-boots","accessory":"choker",
           "primary":"#111111","secondary":"#2B2B2B","material":"velvet","motif":"plaid","motif_render":"pattern"}
```
- Template yang harus dibuat (daftar lengkap ada di `data/sprite_templates_index.json`): 30 atasan, 30 bawahan, 15 sepatu, 25 aksesori, 30 gaya rambut (depan + belakang), overlay makeup, 30 motif.
- **Motif `pattern`** (tile 4×4 yang ditimpa di area `p`): plaid, pinstripe, floral, star, heart, checker, polka-dot, butterfly, paisley, galaxy, graffiti, racing (garis), ocean (gelombang).
- **Motif `trim`** (detail di tepi/kerah/kancing): chain, ribbon, cyber (garis neon), military (kancing + epaulet), varsity (huruf + lis), sailor (kerah), gothic (renda gelap), crystal (kilau), western (fringe), preppy (dasi/lis), hanbok-modern (kerah dongjeong + pita), bohemian (fringe), minimal (tanpa detail), grunge (sobek), royal (aksen emas), angel (sayap kecil/halo), garden (bunga kecil).
- **Material** mengubah shading:

| Material | Efek pixel |
| --- | --- |
| velvet, knit, corduroy | highlight lembut, garis rib (knit/corduroy) |
| leather, vinyl, metallic, satin | highlight tajam 1–2 px, kontras tinggi |
| sequin, crystal, metallic | 2–4 pixel kilau berkedip (animasi 2 frame) |
| denim | titik tekstur + jahitan `a` |
| lace, mesh, organza, chiffon | pola berlubang / semi-transparan (alpha 60%) |
| tweed, brocade, patchwork, pleated, linen, jersey, faux fur | pola tekstur khusus (fur = tepi bergerigi) |

- Rambut di `data/hair.json` punya `sprite.style` + `sprite.color` (warna dua tone dipisah `/`: bagian atas/bawah).
- Makeup di `data/makeup.json` = overlay 1–3 pixel di wajah (lip, eye, cheek, brow, special).

### 3.5 Generator penampilan NPC
Idol NPC dan trainee kandidat dibuat dengan RNG save: kulit, mata, rambut, tinggi, outfit default sesuai konsep agensi. Setiap agensi NPC punya warna identitas yang muncul di outfit grupnya.

## 4. Adegan (scenes)

Semua background 480 × 270, dibuat dari tileset 16 × 16 prosedural + prop sprite.

| Adegan | Isi visual | Interaksi |
| --- | --- | --- |
| **Gedung agensi** (adegan utama) | Potongan samping 3–8 lantai: lobi, ruang dance (cermin, lantai kayu), ruang vokal (mic, piano), ruang rap, studio rekaman (kaca, mixer), kantor CEO, asrama (kasur susun), gym, kantin, ruang konseling, studio konten. Lantai bertambah saat fasilitas dibuka; dekor berubah per level 0–5 | Idol berjalan otomatis ke ruangan sesuai jadwal; klik idol → profil; klik ruangan → upgrade |
| Peta kota | Distrik fiktif: gedung agensi pemain, gedung agensi NPC (warna identitas), stasiun TV, venue, bandara, kafe fansign | Navigasi cepat ke adegan lain |
| Panggung music show | LED backdrop berwarna sesuai konsep, lampu sorot, asap, penonton dengan lightstick warna fandom | Animasi penampilan 20–40 detik, bisa skip |
| Konser | Hall kecil, arena, stadion; jumlah penonton pixel sesuai tiket terjual; laut lightstick | Encore, fanchant (teks popup) |
| Set MV | 12 backdrop sesuai konsep (Girl Crush = gudang neon, Pure = taman bunga, Fantasy = istana awan, dst.) | Preview MV 10 detik |
| Award | Karpet merah, panggung besar, meja grup NPC | Pengumuman pemenang dengan animasi |
| Bandara | Airport fashion: idol berjalan, kilat kamera | Foto → tawaran model |
| Fansign | Meja panjang, antrean fans pixel | Interaksi fans |
| Studio variety | Set acara, kursi, papan skor | — |
| Survival show | Panggung piramida peserta, layar ranking | Ronde eliminasi |
| Peta tur dunia | Peta pixel dengan ikon kota tur | Pilih tujuan |
| Kamar asrama | Lihat siapa sekamar, mood | Atur pembagian kamar |

### 4.1 Perilaku idol di gedung
- Pathfinding sederhana per lantai (jalan kiri/kanan, lift/tangga antar lantai).
- Jadwal minggu ini menentukan tujuan; waktu luang → wander, duduk di kantin, ngobrol (dua idol berhadapan + emote sesuai relasi).
- Kondisi terlihat: stres tinggi → animasi sad + emote awan hujan; cedera → perban; relasi buruk → emote petir saat berdekatan.

### 4.2 Adegan penampilan panggung
- Formasi otomatis berdasarkan jumlah anggota (1–13), center di depan tengah.
- Gerakan koreo = urutan frame dance sesuai tingkat kesulitan; anggota dengan line aktif maju 1 langkah dan mendapat sorot.
- "Shot kamera": zoom integer ×2 ke anggota tertentu saat bagian mereka (close-up).
- Efek: confetti, flash, partikel bintang; skor muncul di akhir.
- Tombol **Skip** dan **×2** selalu ada (solusi K17).

## 5. Aset grafis yang juga dibuat prosedural
| Aset | Ukuran | Isi |
| --- | --- | --- |
| Cover album | 64 × 64 (tampil ×3) | Background konsep, siluet anggota, judul pixel font, nama grup |
| Logo grup | 64 × 24 | Nama grup dengan pixel font + bentuk dekor sesuai konsep |
| Lightstick | 16 × 32 | Bentuk dipilih pemain (bintang, hati, bulat, mahkota, dll.) + warna fandom |
| Photocard | 32 × 48 | Crop karakter + background |
| Ikon UI | 16 × 16 | Minimal 40: uang, fans, stamina, stres, mood, trofi, chart, kalender, mic, sepatu dance, kontrak, berita, SNS, kolab, outfit, rambut, makeup, konser, tiket, pesawat, setting, dll. |
| Potret idol | 32 × 32 (kepala + bahu) | Untuk daftar idol, chat SNS, berita |
| Avatar fans SNS | 16 × 16 | Variasi acak |

## 6. UI
- Panel UI HTML dengan gaya pixel: border 9-slice pixel (CSS `border-image` dari PNG kecil yang digambar kode), tombol dengan efek tekan 1–2 px, scrollbar pixel.
- Font: **Pixelify Sans** (lisensi OFL) untuk judul dan teks; ukuran CSS minimal 16 px; pengaturan ukuran teks 100–150%. Self-host file font (jangan bergantung CDN).
- Palet UI (16 warna):
  `#1B1429` `#2E2244` `#4B3A6B` `#7A5FA3` `#B39DDB` `#F4EEFF` `#FFFFFF` `#FF6FA8` `#FF3E7F` `#FFC857` `#FF8C42` `#5ED6A0` `#2FA8A0` `#4FA3FF` `#2B5FD9` `#E0475B`
- Mode gelap default (cocok untuk suasana panggung), mode terang opsional.
- Target sentuh minimal 44 × 44 px CSS. Semua status punya ikon + teks, tidak hanya warna.
- Opsi **Kurangi gerakan** (matikan flash/partikel).

## 7. Dressing room
- Karakter ditampilkan ×6–×8 di tengah; tombol zoom; putar depan/samping.
- Grid item dengan thumbnail yang dirender dari template (bukan teks saja), label nama warna di setiap swatch.
- Filter: konsep, usage, warna, rarity, dimiliki/belum. Bandingkan 2 outfit berdampingan. Simpan preset. "Terapkan ke semua anggota" dengan warna resmi grup.

## 8. Halaman pengembang (wajib, untuk review oleh pemilik proyek)
- `/dev/sprites`: galeri semua template × palet, semua animasi berjalan, semua warna kulit.
- `/dev/outfits`: 1.000 outfit dipakai pada manekin, paginasi 50 per halaman, filter.
- `/dev/scenes`: setiap adegan dengan data dummy.
- Halaman ini hanya aktif di mode development.

## 9. Audio (opsional, setelah visual)
- SFX prosedural sederhana via Web Audio API (klik, koin, sorak, trofi, notifikasi).
- Slot BGM: `public/audio/bgm/*.mp3` diisi pemilik proyek dengan musik bebas royalti; game tetap jalan tanpa file.

## 10. Performa
- Komposisi paper-doll karakter di-cache sebagai satu texture per (idol, outfit, animasi); render ulang hanya saat penampilan berubah.
- Target: 60 karakter di layar tetap 60 fps di laptop biasa dan ≥ 30 fps di HP menengah.
- Lazy-load adegan; texture atlas per adegan.

## 11. Definisi selesai untuk visual
Sebuah fitur dianggap selesai bila: (1) punya adegan/feedback pixel, (2) tampil benar di skala ×2 dan ×4 tanpa blur, (3) tampil di `/dev/...` bila berupa sprite baru, (4) bisa dipakai di layar HP portrait.
