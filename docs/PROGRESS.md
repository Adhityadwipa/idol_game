# PROGRESS — Rencana kerja K-Agency Story

Claude mengerjakan tugas dari atas ke bawah, mencentang `[x]` saat selesai, dan menulis catatan singkat di bawah tugas. Pemilik bisa mengubah urutan kapan saja.

Tanda 👀 = setelah tugas ini, pemilik sebaiknya membuka browser dan mereview.

---

## Fase 0 — Fondasi
- [x] Inisialisasi Next.js + TypeScript strict + Tailwind + ESLint + Prettier + Vitest + Playwright; git init
- [x] Struktur folder sesuai CLAUDE.md; `config/balance.json` dari SPEC §19
- [x] Salin `data/*.json` ke tempat impor; tipe TypeScript + validasi Zod untuk katalog
- [x] i18n (id default, en, ko) + font Pixelify Sans self-host + palet UI (VISUAL_SPEC §6)
- [x] Kanvas PixiJS dengan skala integer, nearest-neighbor, letterbox, mode portrait
- [x] Local mode (IndexedDB save + auth palsu) sebagai default bila Supabase belum diisi

## Fase 1 — Mesin sprite pixel 👀
- [x] `renderTemplate` + cache + override PNG (VISUAL_SPEC §3.1)
- [x] Tubuh dasar 24×32: 8 warna kulit, 3 tinggi, 8 bentuk mata, tabel anchor per frame
- [x] Animasi: idle, walk, sing, rap, wave, celebrate, sad, sit, sleep, workout, dance-1..5
- [x] 30 gaya rambut (depan + belakang), dukung warna dua tone
- [x] 30 atasan, 30 bawahan, 15 sepatu, 25 aksesori (lihat `data/sprite_templates_index.json`)
- [x] 13 motif pattern + 17 motif trim + efek material
- [x] Overlay makeup (lip, eye, cheek, brow, special)
- [x] Emote bubble + 40 ikon UI 16×16 + potret 32×32
- [x] Halaman `/dev/sprites` dan `/dev/outfits` (1.000 outfit, paginasi) 👀

## Fase 2 — Engine simulasi inti (tanpa UI)
- [x] Tipe data SPEC §5; RNG seed (§4.4)
- [x] `advanceWeek` dengan urutan §4.2 (kerangka)
- [x] Rekrutmen tanpa gacha (§6.1), potensi tersembunyi
- [x] Latihan & kondisi (§6.2–6.3), trait (§6.4), evaluasi bulanan (§6.7)
- [x] Keuangan dasar mingguan/bulanan (§14.3)
- [x] Unit test semua rumus + snapshot 52 minggu deterministik

## Fase 3 — Gedung agensi (adegan utama) 👀
- [x] Tileset prosedural + lantai: lobi, ruang dance, vokal, kantor, asrama (fasilitas level 0)
- [x] Idol berjalan otomatis ke ruangan sesuai jadwal; wander; ngobrol + emote
- [x] Klik idol → panel profil (stat, kondisi, trait, potret); klik ruangan → upgrade
- [x] HUD: minggu, uang, notifikasi, tombol "Minggu berikutnya"
- [x] Onboarding 3 minggu pertama (§15.3) 👀

## Fase 4 — Akun & cloud save
- [x] Supabase: migrasi skema §18.2 + RLS
- [x] Daftar/login email + verifikasi + reset password + magic link (§18.1)
- [x] Slot save 1–3, autosave tiap aksi, snapshot + rollback, ringkasan offline (§4.3)
- [x] Pindah data local mode → akun saat pemain login pertama kali

## Fase 5 — Grup, debut, dressing room 👀
- [x] Bentuk grup: posisi, nama, fandom, warna, logo & lightstick prosedural (§7, VISUAL §5)
- [x] Dressing room lengkap (VISUAL §7), preset, terapkan ke grup
- [x] Pre-debut content + debut

## Fase 6 — Produksi comeback 👀
- [x] Wizard 8 tahap (§8.1) dengan visual tiap tahap (studio, ruang dance, set MV)
- [x] Format rilis, konsep, tema, genre, tren pasar (§8.2–8.4)
- [x] Skor comeback + panel "Kenapa?" (§8.5–8.6)
- [x] Cover album prosedural + photocard

## Fase 7 — Dunia NPC & industri 👀
- [x] Generator 15–25 agensi NPC + 40–60 grup dari `data/npc_names.json` (§11.1–11.2)
- [x] AI agensi mingguan (§11.3), kalender comeback industri
- [x] Peta kota dengan gedung agensi NPC; halaman Industri (§11.4)

## Fase 8 — Chart, music show, promosi 👀
- [x] Chart fiktif + rumus streaming/penjualan (§9.1)
- [x] Music show mingguan + adegan panggung beranimasi, skip/×2 (§9.2, VISUAL §4.2)
- [x] Variety, aktivitas individu untuk semua anggota (§9.3–9.4)

## Fase 9 — Fandom, SNS, krisis
- [x] Lapisan fans & konversi (§10.1)
- [x] Feed SNS dengan avatar pixel (§10.2), event fans + fansign scene (§10.3)
- [x] Skandal & respons krisis (§10.4)

## Fase 10 — Kolaborasi 👀
- [x] Proposal, negosiasi, rumus penerimaan NPC (§12)
- [x] 8 jenis kolab + efek; special stage gabungan di panggung

## Fase 11 — Konser, tur, award, survival show 👀
- [x] Konser (hall/arena/stadion) dengan laut lightstick; tur dunia
- [x] Musim award (§9.5) + adegan karpet merah
- [x] Survival show tahunan (§9.6)

## Fase 12 — Agensi lanjut
- [x] Staf, fasilitas level 1–5 dengan dekor berubah (§14.1–14.2)
- [x] Kontrak 7 tahun, renegosiasi, wajib militer (§14.4)
- [x] Unlock bertahap per level agensi (§14.5)

## Fase 13 — Polish & rilis
- [x] SFX Web Audio, slot BGM
- [x] Mode HP portrait diuji di semua adegan
- [x] PWA, lokalisasi en/ko, halaman pengaturan (en lengkap; ko baru inti UI, teks naratif masih jatuh ke bahasa Indonesia)
- [ ] Deploy Vercel + Supabase produksi (butuh akun pemilik — langkah di `docs/DEPLOY.md`)
- [ ] Balancing dari playtest (balancing awal dengan bot selesai; perlu playtest manusia)

## Catatan sesi
(Claude menambahkan catatan di sini)

### 2026-11-30 — Fase 0 & 1 selesai
- Proyek berada di root repo; game lama "Starlight Agency" dipindah ke `starlight/` (tidak dipakai lagi).
- Stack terpasang: Next.js 16, React 19, TypeScript strict, Tailwind 4, PixiJS 8, Zustand, Zod, Vitest, Playwright, pnpm.
- `config/balance.json` berisi angka SPEC §19. Katalog `data/*.json` divalidasi Zod (`src/data/`): 1.000 outfit, 150 rambut, 69 makeup lolos semua.
- i18n id/en/ko (`src/i18n`), font Pixelify Sans self-host via paket `@fontsource` (Korea memakai font cadangan sistem karena Pixelify tidak punya huruf Hangul), palet 16 warna di `app/globals.css`.
- Kanvas `PixelStage` (480×270, HP portrait 270×480, skala integer, nearest-neighbor, letterbox).
- Mode lokal: save IndexedDB (`src/lib/save/localStore.ts`) + pengguna palsu, banner "Mode lokal".
- Mesin sprite (`src/sprites`): template grid + `renderTemplate` + cache tekstur + override PNG; tubuh 24×32 dengan tabel anchor per frame (16 animasi, 71 frame, 3 tinggi); 8 kulit, 8 bentuk mata, 6 warna mata; 30 rambut (depan+belakang, dua tone); 30 atasan, 30 bawahan, 15 sepatu, 25 aksesori; 13 motif pattern, 17 motif trim, 20 material; 23 overlay makeup; 10 emote, 40 ikon, potret 32×32.
- Halaman `/dev/sprites` dan `/dev/outfits` (50 per halaman, filter konsep/kegunaan/kelangkaan/motif/manekin).
- Test: 24 unit test (termasuk render 1.000 outfit & 150 rambut) + 3 E2E. Screenshot di `docs/screenshots/`.
- 👀 Untuk direview: bentuk rambut (beberapa masih "helm"), sepatu (kecil di 24×32), dan ikon. Format override PNG ada di `docs/SPRITES.md`.

### 2026-11-30 — Fase 2 selesai
- Engine murni TypeScript di `src/engine` (tanpa React/DB): satu `GameState` JSON per save, aksi divalidasi Zod (`applyAction`), `advanceWeek` mengikuti urutan SPEC §4.2.
- RNG = hash(seed, minggu, domain) → refresh tidak mengubah hasil. Test snapshot 52 minggu identik.
- Sudah termasuk logika untuk fase berikutnya (UI-nya menyusul): komeback 8 tahap + skor §8.5, chart, music show, fandom berlapis, feed SNS, skandal & krisis, AI agensi NPC, kolab, konser/tur, award, survival show, staf, fasilitas, kontrak, wajib militer, level & unlock.
- Balancing awal: bot sederhana tidak bangkrut di tahun pertama (5 seed), akhir tahun ±₩50–90 jt. Angka di `config/balance.json`.

### 2026-11-30 — Fase 3 selesai
- `/` = layar awal dengan 3 slot save; `/game` = gedung agensi (PixiJS) dengan HUD, menu, laporan mingguan, modal event/krisis, modal fitur baru, panel profil idol & panel ruangan.
- Gedung potongan samping digambar prosedural: lobi, kantor, ruang dance, vokal, asrama (level 0) + ruangan fasilitas yang dibuka; dekor berubah per level 0–5; trofi tampil di lobi; lift antar lantai; gulir vertikal di HP.
- Idol berjalan ke ruangan sesuai jadwal, memakai animasi sesuai aktivitas (menari sesuai level dance, bernyanyi, tidur, workout), ngobrol dengan emote sesuai relasi, stres tinggi → animasi sedih + awan hujan, cedera → perban.
- Onboarding 3 minggu pertama (rekrut 3 trainee → atur jadwal → evaluasi bulanan).
- 👀 Review: tampilan gedung di `/game` (desktop & HP).

### 2026-11-30 — Fase 4 selesai (kode); butuh kunci Supabase untuk diuji online
- Migrasi `supabase/migrations/0001_init.sql` (skema §18.2, state save sebagai JSONB, snapshot, log, laporan bug) + RLS di semua tabel.
- Halaman `/login`, `/signup`, `/reset-password`, `/update-password` (email+password ≥ 8 atau magic link), `/auth/callback`; sesi cookie httpOnly via `@supabase/ssr` + `proxy.ts`.
- API `/api/saves` (daftar/buat), `/api/saves/:slot` (ambil + progres offline / hapus), `/actions` (aksi divalidasi server), `/rollback`, `/import` (pindah save lokal), `/api/bug`.
- Logika server di `src/server/saveService.ts` diuji dengan repo memori (5 test). Langkah pemasangan: `docs/SUPABASE.md`.
- ⚠️ Belum dicoba dengan project Supabase sungguhan (perlu kunci dari pemilik).

### 2026-11-30 — Fase 5 & 6 selesai
- `/game/groups`: bentuk grup/unit (nama, fandom, 1–2 warna, konsep, 6 gaya logo, 6 bentuk lightstick prosedural), atur posisi, matriks relasi, chemistry, konten pra-debut (cover/reality/showcase).
- `/game/dressing`: preview ×4/×6/×8, depan/samping, thumbnail dari template, label warna, filter konsep/kegunaan/kelangkaan/dimiliki/warna, bandingkan 2 outfit, toko (outfit/rambut/makeup), "terapkan ke semua anggota", cari warna resmi grup.
- `/game/production`: wizard 8 tahap dengan adegan pixel per tahap (studio, set MV per konsep, ruang dance sesuai tingkat koreo), pilihan demo, konsep+tema (kecocokan −2..+2), pembagian line, koreo 1–5, stylist/versi/outfit panggung, sutradara MV, pra-rilis. Cover album & photocard prosedural. Panel "Kenapa?" berisi rincian skor dan saran.
- Debut = rilis pertama (butuh agensi Lv 2).

### Fase 7–9 selesai
- `/game/city`: peta kota pixel (gedung agensi pemain & NPC dengan warna identitas, stasiun TV, venue, bandara, kafe fansign, aula award) yang bisa diklik.
- `/game/industry`: kalender comeback industri 4 minggu ke depan (comeback kuat & rival ditandai), daftar agensi NPC, profil grup dan anggotanya.
- `/game/charts`: MelodyOn, Cirque, HanSales, Global Hot 200 dengan naik/turun peringkat & cover.
- `/game/promo`: pilih music show yang dihadiri (dengan adegan panggung: LED, lampu sorot, laut lightstick, close-up), variety/fansign/live/konten, posting resmi, tawaran individu untuk semua anggota.
- `/game/shows`: hasil music show + tonton encore (Skip/×2), trofi, musim award & special stage.
- `/game/fandom`: lapisan fans, bias per anggota, fans per negara, feed SNS dengan avatar pixel 16×16, adegan fansign.
- `/game/inbox`: krisis/event yang menunggu keputusan, riwayat, log agensi. Skandal muncul sebagai pop-up setelah laporan mingguan.

### Fase 10–13
- `/game/collab`: proposal 8 jenis kolab, rumus penerimaan NPC (§12) terlihat sebelum dikirim, counter offer, hasil (transfer fans, fan war), adegan special stage gabungan.
- `/game/agency`: konser hall/arena/stadion + tur Asia/dunia dengan laut lightstick sesuai jumlah penonton; survival show "Next Debut" (daftar, strategi, ranking, panggung piramida); fasilitas 0–5; staf 12 peran; keuangan bulanan, grafik arus kas, pinjaman; kontrak, wajib militer.
- `/game/achievements`: pencapaian, unlock per level, tema yang bisa dibuka, riwayat award.
- `/game/settings`: bahasa, ukuran teks, tema gelap/terang, kurangi gerakan, SFX & BGM, stamina offline, wajib militer, ekspor/impor save, lapor bug.
- SFX prosedural Web Audio (klik, koin, sorak, trofi, notifikasi); slot BGM `public/audio/bgm/`.
- PWA: manifest + service worker + ikon dari sprite.
- Balancing (bot 3 tahun, 3 seed): tidak bangkrut, inflasi fans NPC dikendalikan (kejenuhan pasar), reputasi tumbuh dari rilis bagus. Trofi pertama butuh comeback grade B–A.
- Belum: pembajakan staf oleh rival (§14.1), deploy produksi, terjemahan Korea lengkap, playtest manusia.
- Test: 50 unit test + 4 E2E lulus; `pnpm build` sukses (31 rute).


### Restyle layar ponsel (permintaan pemilik, referensi gaya game manajemen idol ponsel)
- [x] Bingkai game layar penuh portrait (maks 600 px): gedung mengisi layar (`PixelStage fit="fill"`), header situs disembunyikan di `/game`.
- [x] HUD atas: level + bar EXP, uang, fans (ringkas), tanggal dengan bar kemajuan minggu, banner "Mode lokal".
- [x] Waktu berjalan: jeda / jalan (10 dtk/minggu) / cepat (4 dtk/minggu); berhenti otomatis saat ada dialog/keputusan. Laporan otomatis tampil sebagai banner (ketuk untuk detail). Tombol ⏭ tetap untuk maju manual.
- [x] Toolbar ikon (kotak masuk + badge, chart, SNS, industri, kota, pencapaian, pengaturan).
- [x] Dok bawah: Artis, Produksi, Konser, Promosi, Agensi → panel popup bertab di atas gedung (desktop: modal besar, dok tetap terlihat).
- [x] Gedung: label nama di atas kepala idol (bertingkat bila bertumpuk), bar aktivitas di ruangan yang dipakai, jalan + pohon.
- [x] Idol: tab Trainee / Artis / Rekrut, kartu grid dengan badge rank & ikon peran utama.
- [x] Layar konser baru `/game/concert`: adegan venue, kursi, sewa tempat, harga tiket −/+ (0,6×–1,6×) dengan perkiraan penonton/pendapatan/laba yang transparan.
- Test: 52 unit + 4 E2E lulus.

### Paket fitur 2 (permintaan pemilik)
- [x] Boy group & karakter pria: audisi bisa pilih Wanita/Pria/Acak; badge Girl/Boy/Campuran di grup; sprite pria dibedakan (bahu lebar, rahang tegas, alis tebal, bibir warna kulit, baju latihan gelap); filter dressing room "untuk pria/wanita" (outfit & rambut); nama depan sesuai gender (data/npc_names.json).
- [x] Survival show `/game/survival`: musim girl group (tahun ganjil) / boy group (tahun genap), 60 peserta lintas agensi, 12 episode mingguan (evaluasi level, battle grup, posisi, konsep, final), grade A–F, suara kumulatif, naik/turun peringkat, eliminasi 60→35→20→12/11, piramida debut, dukungan promosi berbayar, grup proyek 2 tahun.
- [x] Penghargaan `/game/awards`: 7 ajang (Silver Screen film & drama, Global Fan Choice, Disc Crown, Golden Wave, Seoul Star, Laugh Star hiburan, Asia Pop) dengan 48 kategori, termasuk pemenang perorangan dari pekerjaan individu (drama, OST, MC, radio, CF).
- [x] Hasil rilis `/game/results`: kartu ringkasan (album, puncak chart, streaming, MV, menang, pendapatan), target milestone, grafik mingguan peringkat chart / penjualan / streaming / MV (hover + tabel).
- [x] Penyegaran visual: warna aksen per menu, dok berwarna dengan ikon berbingkai, pita judul halaman & kartu, tab bergaris, latar titik pixel, 9 ikon baru (piramida, film, TV, radio, disc, vote, hadiah, ♀, ♂).
- [x] Penonton adegan: kursi diisi dari depan sesuai kepadatan; konser = penonton/kapasitas (penuh hanya saat sold out, kursi kosong terlihat); penonton datang perlahan; properti beragam (lightstick, banner, HP, tanda hati, handuk slogan). Music show/fansign: kepadatan dari fans inti & buzz grup. Konser: tab "Perkiraan" / "Konser terakhir".
- [x] Semua daftar berharga diurutkan termurah → termahal (kanal rekrut, kandidat, venue, outfit/rambut/makeup, demo, format, fasilitas, staf, jenis kolab, tawaran); tombol tingkat produksi menampilkan harga.
- [x] Music show harian: 6 acara per minggu (Sel Show Stage · Rab Champion Hour · Kam M! Live · Jum Pop Pulse · Sab Saturday Beat (baru) · Min Sunday Stage), masing-masing punya #1. Halaman Music show: kalender Senin–Minggu + kartu per hari (sampul, #1, 3 besar dengan bar skor, tonton panggung).
- [x] Rekap animasi jadwal mingguan ±15 dtk setelah tiap minggu: latihan (vokal/dance/rap/kelas/istirahat), pekerjaan individu (set drama, studio foto CF/model, bilik radio, studio MC, panggung musikal, rekaman OST, variety), promosi grup (variety, fansign, music show), rilis baru (set MV), konser (penonton sesuai kehadiran), episode survival, dan pengumuman #1 music show per hari. Bisa ×2 / Lewati; bisa dimatikan di Pengaturan. Waktu otomatis berhenti selama rekap.

### Paket fitur 3
- [x] Promosi grup: 10 kegiatan (busking, siaran langsung, dance challenge, tamu radio, konten, majalah, variety, fansign, festival kampus, fan meeting) dengan efek engine berbeda, maks 4/minggu, urut biaya; scene baru: jalan malam, panggung festival, aula fan meeting, bingkai ponsel SNS.
- [x] Gedung baru: lantai dasar tinggi berisi lobi utama (64% lebar: logo, lampu gantung, resepsionis, layar promosi, sofa, rak trofi) + toko merch (rak album/lightstick, boneka, kaus, kasir, pembeli sesuai penjualan); ruang CEO; ruang latihan; asrama paling atas.
- [x] Toko merch: penjualan mingguan dari fans (engine `shop.ts`), info di panel ruangan.
- [x] Rutinitas idol: kerja di ruang aktivitas → istirahat pindah sendiri sesuai kebutuhan (lelah → asrama, stres → ruang CEO/konseling, lapar → kantin, kadang ke toko, biasanya lobi) → ngobrol dengan idol/trainee lain (emote sesuai relasi). Engine: waktu sosial mingguan (stres −, mood +, relasi anggota +).
- [x] Sesi latihan langsung 10 detik: pilih ruangan dari panel idol atau panel ruangan; idol berjalan ke sana, bar 10 dtk, lalu popup GOOD/GREAT/PERFECT + poin tiap skill (utama + tambahan). Maks 3 sesi/idol/minggu, −10 stamina, dibatasi potensi; divalidasi engine (`train_session`).
- [x] Rank skill F–SSS per skill dengan warna berbeda (abu, cokelat, hijau, teal, biru, ungu, emas, merah muda, pelangi), rank maksimal perkiraan dari rentang potensi; bingkai potret & kartu idol berwarna sesuai rank.

### Paket fitur 4
- [x] Rekap animasi mingguan hanya berisi acara yang dijadwalkan (promosi, pekerjaan, music show yang dihadiri, konser, survival, rilis). Latihan & istirahat tidak lagi jadi scene: dianimasikan di ruang latihan gedung beserta bar kemajuan.
- [x] Info tren: chip 🔥 di HUD (konsep & genre teratas) + kartu "Tren minggu ini" per pasar (5 besar konsep & genre, persentase) di Produksi & Industri.
- [x] Relasi antar idol/trainee satu agensi (−100..100: musuh, canggung, kenalan, teman, sahabat, dekat sekali, pacaran) yang berubah lewat sosialisasi mingguan (kecocokan sifat, satu grup, satu ruang latihan); tampil di profil; emote ngobrol di lobi mengikuti relasi.
- [x] Romansa: relasi ≥ 70 (usia ≥ 18) bisa memicu rasa suka → izinkan (pacaran rahasia) / biarkan / larang; pasangan pacaran bisa terkena rumor → akui / tidak berkomentar / minta putus, masing-masing dengan dampak ke fans & kondisi idol.
- [x] Laporan bulan pertama: 4 minggu setelah rilis muncul pop-up grafik per minggu (peringkat chart, total album terjual atau total streaming untuk digital single, views MV) + tabel; bisa dibuka lagi dari Hasil rilis.
- [x] Jadwal promosi & music show hanya berlaku satu minggu, direset otomatis tiap minggu (dengan pengingat di laporan).
- [x] Pop-up hasil rilis bertahap: (1) saat rilis — jumlah pre-order album (pre-save untuk digital single) dibanding rilis sebelumnya; (2) setelah minggu pertama — debut chart, streaming, views MV, penjualan minggu pertama, menang music show, pendapatan; (3) setelah sebulan promosi — grafik per minggu + vonis (HIT/Bagus/Cukup/Kurang), kekuatan, kekurangan, dan masukan konkret (engine `feedback.ts`).
- [x] Brand ambassador: 108 brand fiktif di 24 kategori (perhiasan, fashion mewah, streetwear, kosmetik, skincare, parfum, majalah, jam tangan, sportswear, minuman, teknologi, mobil, maskapai, makanan, kafe, game, bank, kacamata, tas, sepatu, perawatan rambut, operator seluler, aplikasi streaming, hotel & travel) dengan 3 tingkat (lokal/nasional/global mewah) di `data/brands.json`; logo pixel prosedural tiap brand; tawaran mingguan sesuai daya tarik idol, eksklusif per kategori, bayaran mingguan, bisa diputus bila reputasi buruk; halaman `/game/brands` (Tawaran/Aktif/Semua brand); riwayat ambassador di profil idol; scene pemotretan kampanye di rekap mingguan.
- [x] Penghalusan UI: transisi tombol/kartu, animasi masuk panel & dialog (mengikuti "kurangi gerakan"), bar bergerak halus; daftar teks diganti visual — pemilih aktivitas berikon (dikelompokkan), laporan & log dengan ikon per jenis, kotak masuk berupa kartu event, pencapaian berupa lencana, timeline level, fasilitas & staf berikon dengan blok level, kontrak dengan potret & progres, fans per anggota/negara dengan bar, chip statistik grup, pengaturan berikon; perbaikan persentase tren & teks log event.
- [x] Atur posisi member dari profil idol: 13 posisi (leader, main/lead/sub vocal, main/lead dancer, main/lead/sub rapper, visual, center, face, maknae) sebagai chip berikon dengan rank kecocokan F–SSS; posisi unik (leader, main vocal, main dancer, main rapper, center, face, maknae) otomatis pindah dari anggota lain dan divalidasi engine; kecocokan posisi utama memengaruhi skor performa comeback + catatan "posisi kurang tepat".
- [x] Gedung tidak lagi menara bertumpuk: 3 ruangan berdampingan per lantai (±3–4 lantai), lantai dasar lobi lebar + toko, slot kosong "+" untuk fasilitas yang belum dibangun; geser ke segala arah (seret tidak dianggap ketukan), mulai dari lantai dasar; layar lebar memakai skala lebih kecil agar seluruh gedung terlihat; petunjuk "geser" sesaat.
- [x] Tampilan responsif: HP (bingkai portrait, dok bawah), tablet (lebar penuh), desktop ≥1024 px (HUD satu baris, dok jadi bilah samping kiri, menu terbuka sebagai panel kanan sehingga gedung tetap terlihat); skala pixel gedung menyesuaikan lebar layar dan tinggi ruangan menyesuaikan tinggi layar (maks ×1,6).
- [x] Kategori konsep & lini outfit: Dressing room memakai grid kategori konsep berwarna (15 konsep + jumlah item), chip kegunaan & kelangkaan, tab lini (Cocok / Girl group / Boy group / Unisex / Semua); rambut dikategorikan (panjang, pendek, ikat & kepang, bertekstur) dan makeup per jenis (bibir, mata, alis, pipi, spesial); kartu outfit menampilkan konsep berwarna + lambang ♀/♂/⚥. Engine: idol hanya bisa memakai outfit lininya atau unisex; "pakai ke semua anggota" di grup campuran hanya untuk anggota yang cocok; outfit panggung produksi disaring per tipe grup. Pemilihan konsep di produksi berupa chip berwarna dengan penanda tren 🔥.
- [x] Kerja berbayar (`/game/gigs`, data `data/gigs.json`): 22 job promosi berpenghasilan (event mal, pembukaan toko, festival sekolah, acara perusahaan, nyanyi di pernikahan selebriti, jingle iklan, endorse SNS, live streaming, model katalog, majalah, kuis TV, talk show, radio, juri dance, pengisi suara, web drama, kolab kreator, peluncuran game, fashion week, iklan TV, acara & fan meeting luar negeri) untuk grup (maks 2/minggu) dan/atau solo (maks 1/idol/minggu); honor dari popularitas × skill × ukuran grup, syarat level & popularitas, biaya stamina, kadang tampil memukau (+30%); rencana direset tiap minggu; riwayat honor; scene di rekap mingguan.
- [x] Ekonomi diseimbangkan: modal awal ₩500 jt, nilai streaming & potongan album naik, gaji staf ½, biaya MV/koreo/styling turun, sewa & perawatan fasilitas turun.
- [x] Waktu tidak berjalan sendiri: mode default "Manual" — minggu baru maju setelah pemain menekan "▶ Jalankan minggu" (setelah menyusun jadwal/promosi). Mode "Otomatis" (30 / 15 detik per minggu) tetap ada di Pengaturan.
- [x] Brand ambassador: tawaran baru muncul sebagai pop-up Terima / Tolak / Nanti; tiap tawaran punya 3 pilihan kontrak (pendek: bayaran/minggu +20%, standar, panjang ×2 durasi: bayaran/minggu −15%).
- [x] Promosi: 5 aktivitas utama selalu tersedia (busking, siaran langsung, radio, variety, fansign) tanpa syarat level; promosi lain (challenge, konten, majalah, festival, fan meeting) dan semua kerja berbayar hanya datang lewat tawaran mingguan acak sesuai popularitas (kedaluwarsa 2 minggu), bisa diterima atau ditolak.
- [x] Menu "Toko" di dok utama (`/game/shop`): gacha outfit dengan banner lini Girl / Boy / Semua, peluang transparan (Common 60% · Rare 28% · Epic 10% · Legendary 2%), 10× menjamin Epic, pity Legendary tiap 50 tarikan, duplikat jadi uang, animasi kartu hasil; toko outfit (filter lini & konsep, urut termurah), rambut, makeup; tautan ke dressing room. +600 outfit baru (total 1.600, 24 palet warna baru; 102 eksklusif gacha) dari `scripts/gen-outfits-extra.mjs`.
- [x] Progres lebih cepat: kenaikan skill per latihan ×1,8 (sesi 10 detik juga), stres sulit naik (semua sumber stres ×0,55, pemulihan mingguan lebih besar), mood condong senang (target 75, naik lebih cepat saat stres rendah, +mood saat sesi bagus/promosi/fansign).
- [x] Level lebih mudah: kurva EXP ±45% lebih rendah; setiap promosi memberi boost EXP (+15 per aktivitas utama, +25 per promosi tawaran, +12 per kerja berbayar).
- [x] Chart: lagu agensi kita disorot (bingkai emas bercahaya + label KITA), kartu ringkasan "Lagu agensi kita di chart" berisi peringkat di semua chart, filter "hanya lagu kita", medali top 3.
- [x] Undangan award: pop-up Hadir / Tidak hadir pada minggu upacara (hadir: +fans, mood naik, stamina −6; tidak hadir: peluang menang −20% & tanpa scene). Scene upacara setelah minggu itu: per kategori 3 nominasi dengan bar progres yang terisi bertahap, lalu juara diumumkan di panggung (confetti + idol merayakan). Selalu ada kategori baru "Album Terlaris" & "Lagu Streaming Terbanyak", plus kategori lain yang menominasikan agensi kita.
- [x] Konser terbuka sejak awal (tanpa syarat level): 10 venue (kafe live 150, klub 400, hall 1.000, teater 3.000, gedung olahraga 6.000, arena, dome, stadion, tur Asia, tur dunia) dengan blok kapasitas & perkiraan keterisian; harga tiket bebas (₩10 rb–₩500 rb, slider + tombol); bagi hasil tiket idol/agensi (0–60%) yang memengaruhi mood & stres idol; rincian bagian idol per anggota, merch, sewa, laba.
- [x] Tombol "Stamina penuh" di layar utama (pojok kanan atas gedung): stamina semua idol & trainee langsung 100% dengan biaya ₩800 rb (`balance.economy.stamina_refill_cost`); menampilkan rata-rata stamina saat ini, nonaktif bila semua sudah penuh.
- [x] Batas tampilan gedung: maksimal 5 trainee digambar (yang sedang sesi latihan diutamakan); trainee lain tetap berlatih & naik skill (termasuk sesi 10 detik yang diselesaikan di luar layar) dengan penanda "+N trainee tetap latihan (tidak tampil)".
- [x] Fokus produksi: saat memulai produksi pilih Seimbang / Penjualan album (+40% album) / Views MV (+70% MV) / Peringkat chart (+35% streaming) dengan efek samping kecil yang terlihat (`balance.release_focus`); disimpan di rilis.
- [x] Rekap akhir minggu: setelah tiap minggu muncul scene "Juara chart minggu ini" — semua artis yang sedang promosi berkumpul (logo, grup kita disorot), 3 besar chart dengan bar progres, lalu juara di panggung (bisa dimatikan di Pengaturan).
- [x] Artikel brand reputasi tiap awal bulan (pop-up + kartu di halaman Industri): tab Grup (Campuran / Boy group / Girl group) dan Individu (Campuran / Pria / Wanita) berisi idol + 36 selebritas fiktif (aktor, aktris, penyanyi solo, MC, model, komedian), 10 besar dengan poin, bar, dan perubahan peringkat (▲▼/NEW); milik agensi kita disorot.
- [x] Pil latihan di Toko (tab Pil, data `data/pills.json`): 14 pil (vokal, dance, rap, panggung, variety, akting, versi super, karisma, kreator, bahasa, all-rounder, bintang) yang langsung menambah skill (tidak melewati potensi), maks 2 pil per idol per minggu, kapsul pixel berwarna.
- [x] Tawaran brand ambassador lebih sulit: daya tarik kini terutama dari popularitas (fame pribadi + fans grup) dikali visual/fashion & reputasi; hanya idol debut; peluang tawaran per minggu 8–40% sesuai popularitas idol paling populer.
- [x] Menu "Gaya karakter" (`/game/style`, di menu Toko): atur outfit Harian (dipakai di gedung), Latihan (dipakai saat latihan/sesi di ruang latihan), dan Panggung (dipakai di promosi, music show, konser, award, rekap minggu) dengan pratinjau animasi; terapkan ke semua anggota grup.
- [x] Undangan survival show: saat pendaftaran dibuka (minggu 13) muncul pop-up musim girl/boy group — pilih hingga 5 trainee untuk diajukan atau "Tidak ikut".
- [x] Hasil rilis diupgrade: tab "Rekap rilisan" per grup/solo — ringkasan karier (jumlah rilisan, peak terbaik, album terjual, streaming, kemenangan, pendapatan, tanggal debut) dan daftar rilisan per tahun dengan bulan & minggu rilis, format, grade, fokus, peak chart, album, streaming, MV, menang; klik untuk detail.
- [x] Produksi: minggu tidak bisa dijalankan selama ada tahap produksi yang menunggu keputusan (tombol HUD berubah jadi "🔒 Putuskan produksi · Tahap: …" yang membuka halaman Produksi; engine menolak `advance_week` dengan `err.productionPending`). Bila uang tidak cukup untuk opsi termurah tahap itu, minggu tetap bisa maju agar tidak terkunci.
- [x] Featuring (tahap Rekaman): pilih "Tanpa featuring" atau salah satu dari 12 artis agensi lain (satu per grup, vokal/rap ≥ 45) dengan popularitas, bayaran (₩3 jt + popularitas × 25), dan bonus skor (+1 s.d. +8); featuring menambah fans umum & streaming (hingga +35%) dan tampil di rekap rilisan.
- [x] Pil tanpa batas pemakaian (tanpa efek samping); tab Pil menampilkan panel perkembangan skill idol (12 bar dengan garis potensi) dan animasi bar yang tumbuh + label "+N" setiap pil diminum.
- [x] Produksi: kartu "Skill yang dibutuhkan lagu ini" (vokal dari kualitas demo, dance dari tingkat koreo, panggung, visual, karisma, fashion, + kebutuhan genre seperti rap untuk Hip-hop) dengan rata-rata grup vs garis kebutuhan dan chip ✓/✗ per anggota.
- [x] Tahap Visual: styling tiap anggota — pratinjau sprite per member, pilih outfit masing-masing (diurutkan dari nilai gaya tertinggi, ★ = sesuai konsep), "Styling otomatis terbaik", opsi outfit seragam, nilai gaya rata-rata; outfit yang dipilih masuk skor styling dan menjadi outfit panggung anggota setelah rilis.
- [x] Upacara award lengkap setelah minggu upacara yang dihadiri: (1) karpet merah — anggota berjalan masuk di depan dinding step-and-repeat, kilatan kamera wartawan, komentar reporter; (2) wawancara karpet merah; (3) pembukaan oleh MC (selebritas fiktif) di aula dengan layar trofi & meja artis; (4) special stage bila disiapkan; (5) tiap kategori: MC membacakan nominasi (kartu muncul satu per satu) → "dan pemenangnya adalah… 🥁" (bar terisi) → juara di panggung dengan confetti; (6) pidato penerimaan dengan teks diketik bila agensi kita menang (tambahan kalimat khusus daesang); (7) penutupan & foto bersama dengan ringkasan trofi & fans. Bisa dilewati kapan saja; backdrop baru `red_carpet` & `award_hall`.
- [x] Gaya karakter baru ala chibi (mengikuti referensi pemilik): kepala lebih besar & bulat 14×12 dengan sorot pipi, kaki lebih pendek, mata besar gelap 3×4 dengan kilau putih, rambut lebih bervolume dengan helai ahoge, tepi poni/ujung rambut berjumbai, helai gelap bertekstur & kilau melengkung; pembeda gender: perempuan punya bulu mata, rona pipi lebih jelas, bibir merah muda 2 px & dagu lebih lembut; laki-laki rahang lebih tegas, alis tebal, senyum kecil 1 px. Semua 30 gaya rambut, 1.600 outfit, aksesori kepala/wajah (topi, kacamata, anting, dll.) otomatis menyesuaikan kepala baru.
- [x] Kejadian chart (`data/chart_events.json`, 15 jenis): lagu baru maupun lama bisa tiba-tiba melonjak / masuk chart lagi (역주행) karena dance challenge viral, OST drama, fancam viral, cover selebritas, meme, BGM variety, playlist tentara, trending luar negeri, momen award — atau anjlok karena skandal, rumor plagiat, live gagal, gelombang rilisan rival, boikot, investigasi manipulasi chart. Pengali streaming ×1,5–5 (atau ×0,25–0,8) selama 1–6 minggu lalu meluruh; ±22%/minggu untuk lagu pemain, 1–2/minggu di dunia NPC; muncul di laporan mingguan, berita SNS, dan kartu "Kejadian chart minggu ini" + label di baris chart.
- [x] Level ruangan & gedung sampai Lv 10 (biaya hingga ₩11 M): setiap level ruang latihan +12% poin skill latihan (termasuk sesi 10 detik), level gedung +5% untuk semua latihan dan kapasitas trainee hingga 300; panel ruangan & halaman Agensi menampilkan bonus saat ini → level berikutnya; dekor ruangan baru untuk Lv 6–10 dan 10 titik level di gedung.
- [x] Pasar demo (`/game/demos`, menu Produksi): 1–3 tawaran demo baru per minggu dari komposer fiktif dengan grade C–SS (kualitas & hook berbeda, harga sesuai kualitas, kedaluwarsa 4 minggu, sesekali demo "hit"); beli → koleksi (maks 12, bisa dijual ½ harga) → muncul paling atas di tahap 1 produksi sebagai "KOLEKSI" dan gratis dipakai.
- [x] Tawaran kerja di luar idol: tambah pemeran utama film, web drama, DJ radio tetap, pengisi suara, sampul majalah, reality show, fashion week (selain drama, OST, MC, model, CF, musikal, variety, radio); pop-up "Tawaran kerja di luar idol" saat tawaran baru masuk (Terima / Tolak / Nanti); karya dihitung untuk award film/variety & menaikkan stat terkait; scene di rekap mingguan.
- [x] Fitur Jepang terbuka di agensi Lv 10: rilis format Jepang = debut Jepang (lonjakan fans Jepang & buzz), chart Jepang fiktif "Hoshizora Chart" (dari fans Jepang; rilisan Jepang ×4), venue Jepang.
- [x] Venue konser baru: rooftop live (300), konser online (60.000, menjangkau fans semua negara, merch kecil), festival kampus (5.000), taman terbuka (9.000), Hall Jepang (4.000) & Dome Jepang (45.000) — butuh Lv 10, Arena Amerika (15.000), Hall Eropa (6.000). Total 18 venue.
- [x] Pop-up momen penting dengan gaya khusus (sinar berputar, warna per jenis, member merayakan): Perfect All-Kill, #1 pertama, kemenangan music show pertama, million seller, debut grup, debut solo, debut Jepang, dan hasil kolaborasi.
- [x] Variasi identitas grup: 14 gaya logo (bingkai ganda, sayap, lencana, neon, 3D, berlian, kurung, sporty, dll.), 24 warna resmi, 14 bentuk lightstick (bintang, hati, bulat, mahkota, bulan, permata, petir, bunga, kucing, not musik, kupu-kupu, planet, kubus, sayap).
- [x] Merchandise (`data/merch.json`, tab Merch di Toko): 16 barang (photocard, poster, gantungan kunci, stiker, handuk slogan, kaus, hoodie, topi, casing HP, tumbler, boneka, lightstick resmi, season's greeting, photobook, fan kit, box edisi terbatas) dengan harga, biaya, daya tarik; pilih barang per grup (slot 2 + ½ level gedung), laku lebih saat comeback, laporan penjualan minggu lalu.
- [x] Debut solo: pilihan Grup / Solo / Unit saat membentuk grup; solo boleh dari anggota grup (tetap di grupnya, mewarisi 20% fans), produksi pertama = debut solo.
- [x] Pop-up terima/tolak untuk tawaran promosi & kerja berbayar baru (selain brand, tawaran kerja individu, survival, award).
- [x] Desain panggung per venue: kafe bata + lampu untai, rooftop berlatar kota, klub neon & bola disko, teater bertirai, festival kampus, taman terbuka, arena dengan layar samping & tribun, dome/stadion dengan tribun lautan lightstick, studio online virtual; jumlah baris penonton menyesuaikan ukuran venue.
- [x] Kolaborasi lagu (feat/unit/overseas) kini dirilis sebagai lagu sungguhan milik grup kita (masuk chart + pop-up pre-order/minggu pertama/akhir seperti produksi) dan semua kolab menampilkan pop-up hasil.
- [x] Judul lagu & album jauh lebih beragam (`data/titles.json`): 131 kata sifat, 209 kata benda, 101 kata tunggal, kata Korea, kata kerja & tempat dengan 37 pola lagu ("Don't Trust", "Passport in Paris", "#Jackpot", "Shy Like Feather", …) dan 19 pola album ("Vol. 4: Firewall", "Dear My Crown", "Deja vu: Part 9", …); judul yang sudah dipakai dihindari; layar produksi menampilkan 6 ide judul (gaya album untuk mini/full) + tombol ide lain.
- [x] Survival: jumlah line-up debut bervariasi tiap musim (5–12, mis. 6 atau 9) dan nama grup proyek lebih kreatif (suku kata + angka/kata, mis. "PRISM:IX", "MUSE9", "ARC SEVEN", "9HALO").
- [x] Survival: bila trainee kita masuk line-up debut → pop-up "Kelola grup" (atur nama, fandom, konsep, warna, logo, lightstick + kontrak 1/2/3/5 tahun; anggota agensi lain dipinjamkan ke agensi kita) atau "Tidak mengelola" (hanya pilih lama kontrak). Saat kontrak habis: trainee kita kembali berstatus trainee; bila dikelola, muncul pop-up untuk mengontrak anggota dari agensi lain (₩30 jt, bergabung sebagai trainee).
- [x] Grup fokus (maks 2): bila punya > 2 grup, hanya 2 grup fokus yang tampil di gedung & berprogres (latihan, sesi, pil, produksi, promosi, music show, konser, kolab, job grup); grup lain diam (lagu tetap di chart). Pilih/ganti di menu Grup (★ Fokus / Diam). Grup proyek yang baru dikelola otomatis jadi fokus. Trainee selalu aktif.
- [x] Kolaborasi lintas grup: grup NPC juga sesekali merilis lagu kolab bersama (±15%/minggu, partner berpopularitas sebanding, berita SNS); fans grup partner ikut menambah streaming. Kredit "Grup A × Grup B" (+ "(Feat. X)") tampil di semua chart (label KOLAB), music show, award, hasil rilis & laporan; panggung music show, promosi, MV rilis, dan upacara award untuk lagu kolab menampilkan anggota kedua grup.
- [x] Pembuatan grup: pilihan Girl group / Boy group (daftar idol disaring per gender), setiap kartu idol menampilkan level karakter (Lv 1–100 dari skor skill) + rank F–SSS; trainee yang sedang ikut survival (belum tereliminasi) atau debut di grup proyek tidak bisa dipilih (juga divalidasi di engine: `err.survivalBusy`).
- [x] Kolaborasi v2: 38 jenis kolab di `data/collabs.json` (lagu: duet, remix, cover, rap feature, OST drama/game/anime, single amal, lagu liburan, anthem olahraga, fan song, sesi akustik, jingle CF…; panggung: special stage, festival, award, busking, koreografi…; konten: variety, reality trip, masak, podcast, live stream, pemotretan, sampul majalah, fashion film…; global: kolab luar negeri, global remix, tamu tur dunia, OST anime). Pilihan lewat pop-up kartu (pihak kita grup/solo · partner grup/solo/luar negeri dengan pencarian & filter girl/boy · jenis kolab per kategori), bukan dropdown.
- [x] 18 artis luar negeri fiktif (`data/overseas_artists.json`, AS/Jepang/China/Asia Tenggara/Eropa; solo & grup) — muncul lewat kolab, menambah fans di pasar mereka.
- [x] Opsi produksi lagu kolab: genre, konsep, format (digital single / single album), anggaran MV (tanpa/lirik/standar/sinematik), fokus hasil (seimbang/penjualan/MV/chart), bahasa lagu (Korea/Inggris/Jepang/campuran → fans pasar terkait).
- [x] NPC juga mengajak kita berkolaborasi: pop-up "Tawaran kolaborasi!" (Terima / Tolak / Nanti) + daftar di menu Kolaborasi; NPC tetap saling berkolaborasi (kini juga duet solo antar-member).
- [x] Laporan & pop-up dipisah per grup: laporan mingguan punya tab "Umum" + satu tab per grup (logo + jumlah kabar; baris laporan kini membawa `group_id`); rekap akhir minggu menampilkan baris terpisah untuk tiap grup kita (lagu & peringkat); pop-up rilis/momen tetap satu per grup.
- [x] Konser & tur baru — alur 2 langkah: pilih negara dulu (kartu bendera pixel fiktif, fans di negara itu, jumlah venue), lalu venue. Mode: Konser (1 negara atau online), Tur dunia (2–5 negara, urutan = rute, 1 kota/minggu; AS/Eropa butuh unlock tur dunia, Asia butuh tur Asia), Tur agensi (≥2 grup aktif tampil bersama, 1–5 negara, fans dibagi & saling menular). Perkiraan per kota + total (sewa + perjalanan ₩30 jt/kota luar negeri), ringkasan tur setelah kota terakhir, riwayat tur.
- [x] Venue baru per negara: Arena & Stadion Tiongkok, Stadion Asia Tenggara, Teater Amerika, Arena & Stadion Eropa (total 24 venue).
- [x] Keinginan idol (`data/idol_wishes.json`, 32 jenis): pop-up gelembung bicara "Aku ingin coba akting!", "Aku ingin memproduksi musikku sendiri!", mixtape rap, koreografi, MC, variety, kursus bahasa Jepang/Inggris/Mandarin, fashion week, model, vlog, live streaming, liburan, pulang kampung, musikal, DJ radio, ballad, dance cover, busking, acara masak/olahraga, amal, photobook, alat musik, web drama, mentoring produser, balas surat fans, tantangan gym, DJ set. Muncul ±40%/minggu (maks 3 menunggu, berlaku 3 minggu), dipilih sesuai bakat/potensi, sifat & stres. Izinkan → bayar biaya, skill naik (hingga potensi), mood/stres/stamina/popularitas berubah; keinginan produksi musik menghasilkan demo buatan idol di koleksi demo. Tolak → mood turun (lebih kecewa bila pemberontak/ambisius). Hasil ditampilkan dengan animasi idol bersorak/sedih; keinginan yang ditunda ada di Inbox.
- [x] Semua kartu tawaran (brand, kerja di luar idol/majalah, promosi & job grup, kolaborasi) menampilkan kredit: foto idol (atau logo grup) + nama idol + logo & nama grup + agensi ("Agensi kita" atau nama agensi lain). Tawaran kolab menampilkan dua kredit: "Dari" (idol/grup yang mengajak) dan "Untuk" (idol/grup kita).
- [x] Dunia industri lebih ramai & sulit: ±30 agensi NPC, ±120 grup (dulu ±50), termasuk grup legenda (8–10 tahun, fandom raksasa) di tiap agensi besar dan ±20 penyanyi solo; ukuran grup 2–13 anggota; 140 nama grup fiktif. Brand reputasi individu tetap campuran (40 idol + 20 selebritas).
- [x] Nama idol selalu disertai grupnya, mis. "JIWOO (LUMINA)", di laporan, berita SNS, log, event, tawaran brand/kerja, adegan mingguan, keinginan idol, upacara award, kartu idol, dll. (helper `idolTag`).
- [x] Menu Promosi dipisah per grup: tab tiap grup fokus (logo + jumlah tawaran) berisi promosi grup itu + tawaran individu anggotanya; tab "Lainnya" untuk trainee/solo.
- [x] Perbaikan UI "tidak ada yang keluar kotak": audit otomatis Playwright di semua 25 halaman (lebar iPhone SE 320 px) → 0 temuan; aturan CSS pengaman (item grid boleh menyusut, teks paragraf dipatah, select/input/kanvas sprite maks. 100% lebar kotak, anak flex-col tidak melebar), baris lightstick & tombol bentuk grup membungkus, tab jenis kolab 2 kolom di HP, label menu bawah mengecil di layar ≤380 px.
- [x] Semua pop-up (Modal, keinginan idol, pemilih kolab, dll.) dirender lewat portal ke `<body>` dan selalu tepat di tengah layar — tidak ikut panel yang di-scroll; isi panjang di-scroll di dalam kotak (maks. 90% tinggi layar).
- [x] 5 ajang award baru (total 12 per tahun): Melody Makers (produser terbaik, penulis lirik, produser pendatang baru, lagu kolaborasi, lagu ciptaan sendiri), Dance Crown (performa grup, koreografer, penampil panggung, dancer pria/wanita), Drama Night (aktor, aktris, idol-aktor, OST drama, pasangan drama), Global Star (grup & solois global, artis terbaik di Jepang, ikon global, kolaborasi global), Creator & Style (kreator konten, model, cover, amal, grup konten).
- [x] Karya idol dicatat untuk nominasi (`year_works` + `career_works`): tawaran kerja (drama/film/web drama → akting, MC, radio, model, OST…), keinginan idol yang dikabulkan (akting, produksi musik, lirik, koreografi, vlog, amal, bahasa…), lagu dari demo buatan idol (produser + penulis lirik, `producer_id` di rilisan), featuring & kolaborasi (termasuk global). Idol kita yang punya karya ikut diundang & dinominasikan; popularitas pribadi ditimbang √ agar karya nyata lebih menentukan.
- [x] Isi stamina: biaya sesuai total stamina yang kurang (₩60 rb/poin, maks ₩100 jt); otomatis terisi penuh di akhir minggu bila ada idol/trainee dengan stamina < 50% dan uang cukup (saklar AUTO ON/OFF di samping tombol; laporan mingguan mencatat hasilnya).
- [x] Pasar rilis / debut Korea · Jepang · Global di layar Produksi (untuk grup yang sudah debut maupun pradebut — debut langsung di Jepang/global): Jepang butuh unlock Lv 10 + rata-rata bahasa Jepang ≥ 30, Global butuh Lv 10 + bahasa Inggris ≥ 30. Rilisan Jepang kuat di chart Jepang (×4) & streaming luar negeri ×1,3; rilisan global streaming luar negeri ×2,2 (Korea ×0,45) + fans AS/Eropa/SEA. Debut pertama di pasar itu memberi lonjakan fans + pop-up momen "DEBUT JEPANG!" / "DEBUT GLOBAL!". NPC agensi asing/besar juga merilis untuk Jepang/global.
- [x] Chart per wilayah (tab Korea / Jepang / Global) + chart global gabungan baru **Skyline Global 200** (nama fiktif): streaming luar negeri + penjualan album + views MV semua rilisan; label pasar (JP/GLOBAL) di baris chart; deskripsi tiap chart.
- [x] Tampilan HP dirapikan (review screenshot 25 halaman di iPhone): saat menu terbuka, baris ikon pintasan & baris Mode lokal/Tren disembunyikan di HP sehingga isi halaman ±35% lebih luas; baris ikon pintasan di beranda kini 8 kolom pas (tidak terpotong); judul halaman (pita) & tab panel lebih ringkas di layar < 640 px; padding isi panel lebih kecil; kartu panduan awal hilang otomatis setelah selesai. Audit kotak-keluar tetap 0 temuan.
- [x] Budaya fandom (`src/engine/fanlife.ts`, `data/fan_celebrations.json`):
  - Ulang tahun member & anniversary debut grup → pop-up perayaan (kue pixel, member bersorak) dengan 5 pilihan masing-masing (siaran langsung, birthday cafe, foto spesial, lagu untuk fans, iklan subway/billboard; live/fan meeting/fan song/photobook/konser spesial anniversary) atau lewati; efek popularitas, loyalitas & mood fans, buzz, fans baru, postingan Official di SNS.
  - Fan club resmi per grup: rekrutmen angkatan baru 1× per tahun (Basic ₩30 rb / Premium ₩60 rb), jumlah anggota dari fans inti & loyalitas, iuran masuk agensi, memperkuat voting music show.
  - StarChat (aplikasi pesan berbayar fiktif) per idol: buka akun ₩5 jt, pelanggan tumbuh dari popularitas, pendapatan mingguan, mood idol naik.
  - Fancam mingguan per member + lencana ACE (ranking popularitas di halaman Fandom).
  - Kampanye voting fans saat promosi (₩8 jt): bobot voting music show ×1,6 minggu itu.
- [x] Chart per wilayah realistis: 18 artis Jepang fiktif (idol & solo, `data/jp_artists.json`, agensi "Sakura Records") + 32 artis global (AS/Eropa/China/SEA) kini aktif merilis lagu (NPC), tiap artis punya lagu katalog sejak awal; streaming chart Korea mengikuti porsi fans di Korea → chart Korea didominasi idol Korea, Hoshizora didominasi artis Jepang, Skyline Global 200 & Global Hot 200 didominasi artis global. Artis luar negeri juga ikut award (mis. Artis Terbaik di Jepang, Grup/Solois Global) dan bisa diajak kolab (tab Luar negeri termasuk artis Jepang). Save lama otomatis mendapat artis ini.
- [x] UI chart di HP: judul & artis satu baris (terpotong "…"), label (★ kita, KOLAB, pasar, kejadian chart) di baris kecil sendiri, kolom angka ringkas — tidak ada lagi teks yang turun ke bawah per huruf.
- [x] Single pre-release (untuk single/mini/full/repackage/Jepang): pilih tanpa / 1 / 2 / 3 minggu sebelum rilis penuh (₩20 jt); pre-release otomatis keluar di tahap produksi yang sesuai, menambah buzz, dan skor album utama naik sesuai kesuksesannya.
- [x] 25 kejadian baru dengan konsekuensi (`data/story_events.json`): klip viral, fashion bandara, tuduhan lip-sync, sasaeng, pingsan di panggung, plagiat koreo, donasi, hadiah mahal, video lama, sikap di TV, latihan viral, calo tiket, fan war, body shaming, iklan kontroversial, solo stage, akun diretas, surat fans, meme, penguntit dorm, insiden kostum, lagu bocor, manipulasi views, salah ucap bahasa, protes award. Tiap pilihan menampilkan perkiraan (fans ±%, uang, buzz, peluang berhasil & risiko gagal); setelah memilih muncul pop-up hasil (fans +/− nyata, uang, buzz). Telat menjawab = efek buruk ×1,5. Peluang kejadian mingguan 45%.
- [x] Jadwal latihan otomatis (default aktif untuk semua idol & trainee): tiap minggu aktivitas berganti sendiri — skill dengan celah potensi terbesar (bobot posisi di grup, skill inti vokal/dance/rap/stage diutamakan), skill minggu lalu dikurangi agar bergiliran; otomatis istirahat bila stamina < 35 dan konseling/istirahat bila stres > 55. Mengatur aktivitas manual mematikan otomatis untuk idol itu; tombol "Otomatis semua" & saklar per idol di halaman Jadwal.
- [x] Hiatus sukarela: tombol "Hiatus grup" (menu Grup) & "Hiatus" per idol (menu Jadwal) — 2/4/8/12 minggu, bisa kembali lebih cepat; grup tidak bisa promosi/produksi, stres anggota turun tiap minggu, mood fans turun sedikit lalu naik saat kembali (+buzz). Pop-up berita gaya koran "K-POP DAILY" saat hiatus diumumkan & saat kembali, plus postingan Official SNS.
- [x] Pop-up berita saat kontrak grup proyek survival berakhir (dikelola sendiri maupun oleh penyelenggara): menyebut anggota kita yang kembali sebagai trainee; bila dikelola sendiri lanjut ke pop-up kontrak anggota agensi lain.
- [x] Featuring & kolab dengan artis agensi sendiri: daftar featuring memuat hingga 8 idol agensi kita (fee ₩1 jt, label "Agensi kita"); menu Kolaborasi punya tab "Agensi kita" (grup & idol sendiri) — kolab internal selalu diterima, biaya & hasil 100% milik agensi.
- [x] 12 konsep baru (Dreamy, Summer, Sexy, Futuristic, Horror, Street, Royal, Vintage, Mystic, Healing, Cyberpunk, Teen) & 12 genre baru (Hyperpop, Latin pop, Drill, Lo-fi, Disco, Orchestral, Reggaeton, Trap, UK garage, Bossa nova, Pop-punk, Amapiano).
- [x] Perpaduan konsep × genre 5 tingkat (Buruk / Kurang / Biasa saja / Bagus / Sangat bagus) dari `data/combo_fit.json`: meter langsung di tahap Konsep, pop-up hasil setelah disimpan, memengaruhi skor & tren. Genre demo bisa diaransemen ulang di tahap Konsep (₩8 jt, kualitas demo −3).
- [x] Hasil kegiatan dengan angka (`src/engine/works.ts`, judul fiktif di `data/work_titles.json`): majalah → eksemplar terjual; drama → rating TV + penayangan online; film/musikal → penonton; web drama/CF/live → penayangan; variety/MC/talk show → rating; radio/DJ → pendengar; OST/jingle → streaming; model/fashion week → jangkauan; brand ambassador → produk terjual + kenaikan penjualan (bulan pertama & akhir kontrak). Dihitung dari popularitas, skill terkait & mood; 4 tingkat (Kurang laku / Biasa / Sukses / HIT) yang mengubah fame & fans yang didapat. Pop-up "Hasil kegiatan keluar!" (sampul majalah, layar TV, poster box office, kartu brand) dengan angka naik; tercatat di profil idol & "Catatan kegiatan" grup.
- [x] Kehadiran award hanya untuk yang dinominasikan: award perorangan (aktor, MC, produser, model…) hanya dihadiri idol yang masuk nominasi, award grup/rilisan dihadiri grupnya; undangan hanya memuat idol dengan karya relevan; efek hadir (fame, mood, stamina) hanya untuk yang hadir.
- [x] Kategori award penyanyi solo: Penyanyi Solo Pria/Wanita Terbaik, Pendatang Baru Solo, Vokal Solo Terbaik, Lagu Solo Terbaik (award musik) dan Album Solo Terbaik (award disc).
- [x] Grade artis F · D · C · B · A · S · SS untuk semua grup & solo (`src/engine/grade.ts`): popularitas (maks 55) + hasil rilisan (skor rata-rata, penjualan/streaming, peringkat chart terbaik, trofi; maks 45). Badge tampil di chart, menu Grup (beserta rincian skor), Industri, dan pemilih partner kolaborasi.
- [x] Opsi produksi lebih banyak (`data/production_staff.json`, semua nama fiktif): 10 koreografer & 10 sutradara MV dari Pendatang hingga Legenda (kualitas, honor, spesialisasi konsep → bonus bila cocok; nama besar menambah hype), plus 16 set MV (studio, atap gedung, sekolah, gang neon, pantai, ladang bunga, kedai retro, gudang, gereja tua, istana, padang salju, gurun, luar angkasa CGI, luar negeri, dll.) dengan bonus visual & kecocokan konsep.
- [x] Perpanjangan kontrak grup proyek survival (`src/engine/renewal.ts`): 4 minggu sebelum kontrak habis muncul pop-up (grade, fans, trofi, sisa minggu) dengan pilihan 1/2/3/5 tahun + perkiraan biaya, atau "Biarkan bubar"/"Nanti" (pengingat di menu Grup). Lalu ruang negosiasi per agensi asal trainee — tiap agensi punya sikap berbeda (setuju, minta biaya lebih, minta bagi hasil, hanya kontrak pendek, menolak) dengan gelembung ucapan; pemain bisa Terima / Tawar balik (maks 2×: bisa berhasil, mereka bertahan & menaikkan tuntutan, atau tersinggung lalu menolak) / Bujuk / Lepas anggota. Setelah ditandatangani: biaya dibayar ke agensi, kontrak diperpanjang, bagi hasil diperbarui, anggota yang dilepas kembali ke agensinya (fans sedikit turun), dan muncul berita "K-POP DAILY".

- [x] Polish UI/UX & karakter: baju latihan default bervariasi per idol (deterministik dari penampilan: kaus/hoodie/jaket track/rompi, celana jogger/track/cargo/biker shorts, 8 palet warna); kartu idol: ikon peran pindah ke samping nama (tidak lagi menutupi sprite), bar stamina/stres diberi ikon + label aksesibel (role="meter"). Screenshot: docs/screenshots/v46-idol-cards.png
- [x] UI lebih "hidup": latar halaman bergradasi + cahaya radial, tombol/dok/ikon dengan kilap atas & bayangan bawah, tombol emas dengan kilau bergerak (mati saat "kurangi gerakan"), panel bergradasi dengan tepi terang di atas, HUD kaca bergradasi; gedung: langit malam bergradasi, sorot lampu plafon + bayangan lantai per ruangan, label nama bergradasi dengan outline. Screenshot: docs/screenshots/v47-living-*.png
- [x] MI update (dokumen pemilik) batch 1:
  - Chart & artis Tiongkok: chart Qinyue (wilayah CN), 4 agensi C-pop (data/cn_names.json) dengan ±18 grup & solois, rilisan pasar CN; ditambahkan juga ke save lama (cn_v1). C-pop tidak dinominasikan di ajang Korea.
  - Chart negara lain sulit dimasuki tanpa fans di negara itu (gerbang fans JP 60rb / CN 80rb / luar negeri 250rb); pendengar umum luar negeri hampir tak ikut untuk rilisan Korea.
  - Lonjakan/jatuh chart: aturan sama untuk pemain & NPC, peluang per lagu kecil dan naik dengan popularitas (maks 3/minggu).
  - Lebih kompetitif: pemasukan pemain ×0.75, pertumbuhan fans grup pemain ×0.6 per minggu (balance.json); brand reputasi: bobot buzz dibatasi ukuran fandom (rookie tidak langsung masuk).
  - Tawaran brand, individu, dan promosi jauh lebih jarang untuk artis yang belum populer, makin sering seiring popularitas.
  - Durasi produksi per format: single digital 7 minggu, mini 9, full album 15 (+promo).
- [x] MI update batch 2: merch toko 16 → 36 jenis (badge, akrilik stand, lomo card, polaroid, LP, kaset, DVD konser, piyama, parfum kolaborasi, dll.; dipilih per grup di Toko → Merch). Staf: semua peran kini berpengaruh — A&R (demo genre tren +12%/level, hook +2/level) dan Marketing (streaming luar negeri +10%/level) ditambahkan; deskripsi efek tampil di halaman Agensi.
- [x] MI update batch 3 (visual): latar pemandangan senja di home & semua halaman (langit gradasi, bintang, bulan, bukit, kota berlampu; versi siang untuk mode terang); gedung agensi: langit senja, bulan, awan, 2 lapis gunung, kota berlampu yang terlihat di atas atap & lewat slot kosong; interior & atap naik kelas tiap 2 level (list lantai → panel dinding & molding → lantai marmer → list emas & neon atap → lampu dinding & lampu sorot). Screenshot: docs/screenshots/v48-*.png
- [x] MI update batch 4: artis lain tampil di adegan — upacara award (karpet merah, kursi aula, penutupan berisi perwakilan grup nominasi lain) dan panggung music show/promosi (opsi `guests` di PerformanceView: perwakilan grup lain yang sedang promosi berdiri di sisi panggung, menonton/melambai).
- [x] MI update batch 5 (karakter): gaya mendekati referensi pemilik dalam grid 24×32 — iris mata bergradasi (makin terang ke bawah) + kilau, garis luar cokelat hangat mengikuti warna kulit/rambut (bukan hitam rata), pita kilau & bayangan ujung rambut. Potongan baru: 14 atasan (sailor blouse, tube top, peplum, cami, tweed jacket, cropped knit, oversized tee, mandarin shirt, military jacket, tank top, suit vest, school blazer, puffer, flannel), 12 bawahan (tiered/pencil/bubble/denim mini/plaid skirt, slim chinos, carpenter, tapered slacks, sweatpants, denim shorts, wide cargo, cropped trousers), 10 gaya rambut (side ponytail, long layered, twin braids, princess half-up, see-through bangs, messy fringe, dandy cut, hush cut, tied-back long, shoulder perm). +400 outfit (total 2.000) dibagi lini cewek/cowok/unisex, +30 item rambut (total 180). Screenshot: docs/screenshots/v49-*.png. Catatan: desain ulang penuh ke resolusi 2× (≈48×64 seperti referensi) belum dilakukan — perubahan besar terpisah.
- [x] Karakter PNG dari pemilik (docs/VISUAL_ASSET_SPEC.md, Milestone 2 awal): 44 sprite dipotong dari sheet referensi (`scripts/import_sheet.py`, deteksi sel otomatis + pratinjau, nearest-neighbor, palet terkunci) ke `public/sprites/overrides/{girl,boy}/{base,full}` 48×64 (= 24×32 logis, res 2). `src/sprites/pngChar.ts` memakai PNG apa adanya di semua layar & adegan; hanya rambut & kulit dipetakan ke warna idol; outfit katalog → sprite dengan warna pakaian terdekat; trainee tanpa outfit → base. Animasi sementara: geser/lompat/balik sprite. Prosedural tetap sebagai cadangan bila PNG tidak ada. Status aset: needs_review (docs/ASSET_MANIFEST.md). Screenshot: docs/screenshots/v50-*.png
- [x] Karakter baru dari sheet-19 (pemilik): 6 pose base + 8 ekspresi per gender (`import_sheet.py --alpha --spec`, sheet berlatar transparan). Perbaikan ke spec: outline hitam → #2B1E2F, sepatu → sneakers putih, logo di punggung hoodie cowok dihapus, palet ≤24 + warna aksen (emote/pipi/kaus putih tidak lagi tercampur), tampak samping dibalik menghadap kanan. Pose per animasi: jalan → samping, lambai/selebrasi → lambai, sedih → depan-2, rap → berpikir. Recolor diperbaiki: poni ikut diwarnai (hanya mata gelap dikecualikan), helai terpisah lengan ikut, kaus putih tidak jadi kulit, tangan/kaki ikut warna kulit. Ekspresi belum dipakai di game. Screenshot: docs/screenshots/v51-*.png
- [x] Recolor karakter sheet-19 dibersihkan: garis helai & highlight rambut ikut warna baru (tidak ada bercak gelap/cokelat lagi), pengecualian mata hanya kotak di bawah garis bulu mata yang punya kilau putih (poni tidak lagi tersisa cokelat), highlight kulit paling terang & pipi merah muda ikut nada kulit. Screenshot: docs/screenshots/v52-recolor.png
- [ ] (PREVIEW, belum dipakai) Karakter berlapis chibi 48×64 (`src/sprites/chibi.ts`): rambut belakang → badan/kulit → bawahan → sepatu → atasan → wajah → rambut depan; 40 gaya rambut, 8 bentuk mata, pakaian katalog dipetakan. Tinjau di /preview/chibi; template PNG per bagian di docs/art-template/. Menunggu persetujuan pemilik sebelum menggantikan karakter game.
- [x] Karakter = sheet-20 pemilik apa adanya (tanpa ganti warna rambut/kulit); 4 pose dasar + 18 outfit per gender. Sheet-19 dipindah ke art/imported/sheet-19.
- [x] Karakter dikembalikan ke karakter asli game (prosedural) atas permintaan pemilik; PNG sheet dipindah ke art/imported/live-overrides (tidak dihapus).
- [x] 35 gaya rambut baru (dipisah cewek/cowok) + 12 warna mata baru dipakai idol baru; katalog rambut 285 item; sistem chibi berlapis dihapus.
- [x] Pre-rilis: 8 opsi promosi (spoiler, foto konsep, teaser, medley, track film, teaser MV, live hitung mundur, challenge; buzz maks 25) + judul single pre-release ditentukan pemain. Reputasi agensi tampil di Agensi; reputasi grup (30% dari agensi) sedikit memengaruhi kolaborasi, music show, award. Pop-up hasil wish idol (mood/stres/ketenaran/buzz/demo). Pendapatan pemain ×0,5, pertumbuhan fans pemain ×0,35. Latar lebih cerah + siang/malam menurut jam perangkat.

- [x] Profil idol: kotak besar Vokal/Dance/Rap (nilai + rentang potensi) di atas profil; kartu kandidat juga menampilkan Rap.
- [x] Audisi agensi (tab Rekrut): cakupan regional/nasional (pilih negara)/global, budget, rentang usia, kategori girl/boy/campur, durasi 1–8 minggu; budget dibayar di depan, di akhir muncul pop-up semua kandidat (`start_audition`, `finishAudition`).
- [x] Batas fans per kegiatan promosi: maks 10rb (`balance.fans.promo_max_gain`), tetap bergantung jenis promosi & hasil performa.
- [x] Karya ciptaan member (lagu/lirik/koreografi) dengan judul & peringkat C–SS dari skill; pop-up saat dibuat; tawaran beli dari grup NPC dengan negosiasi (jual/tawar/tolak, pembeli bisa tawar balik sekali); tab Karya di profil (ciptaan, diskografi, riwayat kegiatan). Pratinjau karakter kartun dibatalkan.
- [x] Award: faktor kejutan ±25% (juri/voting) sehingga peringkat teratas tidak selalu menang. Karya terjual langsung dirilis grup pembeli (judul karya, masuk chart, label ✍ Ciptaan … di chart; profil menampilkan puncak chart).
- [x] Event dari fans (15 jenis, data/fan_events.json): saat ulang tahun/anniversary atau acak (makin setia makin sering), untuk grup atau satu member; efek dasar langsung + pop-up tanggapan agensi (kunjungan kejutan, posting terima kasih, kirim hadiah, siaran langsung, atau biarkan).
- [x] Panel LIVE di home: penjualan album/streaming naik bergerak + peringkat chart + feed pembeli selama 2 minggu setelah rilis; panel pre-order seminggu sebelum rilis. Tahap konsep: pilih rilis foto konsep/mood film/logo/poster; pop-up reaksi fans & netizen (persen positif, komentar, buzz) di tahap konsep & pre-rilis.
- [x] V2.0/V2.1: pop-up "Yang baru" per versi (`data/changelog.json`, `src/ui/game/WhatsNew.tsx`, localStorage `kas-seen-version`); pop-up eliminasi survival + menu semua finalis (trainee kita disorot), label peringkat/tereliminasi di kartu trainee; peringkat survival = suara × skill × grade (`points`).
- [x] V2.2: nama/logo/warna survival show unik per musim (`survivalBrand(year)`), riwayat survival di tab Karya idol (`idol.survival_history`), label survival di kartu trainee dihapus.
- [x] V2.3: investasi saham agensi lain (`src/engine/holdings.ts`, level 10 `acquisition`), dividen mingguan, label induk (level 12 `investor`) menaungi agensi akuisisi + rekanan; UI `src/ui/game/Holdings.tsx` di halaman Agensi.
- [x] V2.4: tambah member ke grup debut (`addMember` di agency.ts, aksi `add_member`) + pop-up reaksi publik 8 komentar (`rollMemberReaction`); 15 story event baru (berita/fans/lainnya) di data/story_events.json; peluang event mingguan 0.45→0.55.

- [x] V2.5: grup Girl/Boy/Campuran, tipe Idol/Band (instrumen menggantikan dance untuk band), skill Gitar/Keyboard/Drum/Bass + latihan; survival grade S/SS + trainee elit.
- [x] V2.6: daftar artis per agensi (grade, member, fans, trofi, trainee) di investasi & label; 10.114 nama grup + ±31 rb kombinasi nama karakter.
- [x] V2.7: filter negara (multi-pilih) di rekrutmen.
- [x] V2.8: fokus wilayah grup (KR/JP/CN/Global) mengarahkan fans & pasar rilis; transfer trainee (terima/tolak, label/akuisisi lebih mudah); artis sendiri jadi produser & koreografer.
- [x] V2.9: manajer artis (data/managers.json, src/engine/managers.ts): grup di luar fokus tetap berlatih, comeback & promosi lewat proposal setujui/ide lain/tolak; produksi manajer tidak memblokir minggu.
- [x] V3.0: konser label (tour kind `label`, grup agensi lain di label, bagi hasil + jeda 12 minggu); manajer mengajukan konser, kolab, brand; perkiraan laba konser memakai potongan pemasukan yang sebenarnya.
- [x] V3.1: manajer lebih kalem (jarak comeback 16 minggu, jeda antar-usulan 6 minggu, job maks 1/4 minggu, pop-up sekali per usulan). Angka simulasi V3.0 di DECISIONS diukur sebelum perubahan ini.
- [x] V3.2: kanal berita (`src/engine/news.ts`, `data/news.json`, `/game/news`) + tanggapan resmi; keluarkan member & bubarkan grup (`agency.ts`); agensi label bisa menerima/menolak dan mengajukan permintaan (`src/engine/label.ts`). Screenshot: docs/screenshots/v32-news-label-exit.png.
- [x] V3.3: Dunia Idol (`/game/hub`, `src/engine/{hub,alumni,memories}.ts`, `data/hub.json`, `src/ui/game/hub/`): siaran langsung, obrolan grup, kisah satu fans, buku kenangan, semesta MV, lelang demo, hari tukar posisi, pekan olahraga, kafe, alumni, konser reuni, kode teman, museum & warisan. Screenshot: docs/screenshots/v33-hub-*.png.
- [x] V3.4: 15 fitur Dunia Idol tahap 2, menu dikelompokkan (`HUB_SECTIONS`). Mesin: `src/engine/craft.ts` (lagu berlapis, poster, kode berbagi), `studio.ts` (poster, musikal, tukar lagu, lagu tertidur, sayembara kostum, lagu musiman, kartu foto), `town.ts` (bagaimana jika, kapsul waktu, radio, hantu, kedai, kelas anak, kota). UI: `src/ui/game/hub/{Create,Town}.tsx`, `src/ui/tune.ts` (pemutar lagu), `SeasonFx.tsx` (cuaca di gedung). Tes: `src/engine/dream.test.ts`.
- [x] V3.5: tampilan ala tower. Gedung baru (`src/scenes/rooms.ts`, `building.ts`), menu atas transparan dengan susunan sama, target ruangan (`QuestCard.tsx`), kios CD (`LivePanels.tsx`), perjalanan mobil + komentar fans + layar sukses (`WeekPlayback.tsx`), pesta atap (`Milestones.tsx`), tab hasil rilis, podium eliminasi, confetti (`confetti.ts`). Belum dikerjakan: atelier kostum/lightstick (preview menunggu persetujuan). Screenshot: docs/screenshots/v35-*.png.
- [x] V3.6: atelier (`/game/atelier`, `data/atelier.json`, `src/sprites/atelier.ts`, `src/engine/atelier.ts`): racik kostum/rias tiap member, hiasan kepala & punggung, sampai 4 aksesori tambahan, lightstick rakitan dengan 8 pola cahaya, tiga warna fandom; gaya Cool/Cute/Pure/Sexy + pilihan konsep visual di tahap 5 produksi. Screenshot: docs/screenshots/v36-atelier-*.png.
- [x] V3.7: sisa kontrak di profil artis debut (`contractTerms` di `agency.ts`); panel LIVE kembali ke kartu lama (kios CD V3.5 dihapus).
- [x] V3.8: setlist konser, kotak album, identitas era, julukan fans, duel trainee, toko pop-up, rumah terbuka (`src/engine/brand.ts`, `src/ui/game/hub/Brand.tsx`, `src/ui/game/Era.tsx`, `src/sprites/era.ts`; konten di `data/hub.json`). Screenshot: docs/screenshots/v38-*.png.
- [x] V3.9: panggilan video fans, dinding pesan lobi, lomba mirip artis, paket dari rumah, taruhan member, camilan edisi artis (`src/engine/life.ts`, `src/ui/game/hub/Life.tsx`); kertas pesan juga terlihat di lobi gedung.
- [x] Visual panggung, panel, karakter: rangka lampu + penonton dari belakang + hati (`performance.ts`), panel krem (`globals.css`), kilau rambut, mata, frame antara dance (`smooth` di `anchors.ts`). Pratinjau: /preview/rooms, /preview/stage.
- [x] Rambut tren: 28 gaya girl + 28 boy (`TREND_HAIR_*` di `hair.ts`), 5 teknik warna (`parseHairColor`), katalog 285 → 771 (`scripts/gen-hair-extra.mjs`), filter girl/boy di toko rambut. Pratinjau: /preview/hair.
- [x] Aksesori kepala: 29 topi/bando, 10 kacamata/masker, 10 jepit/pita (`headwear.ts`, overlay `acc-*` lewat sistem makeup), 127 item (`scripts/gen-accessories.mjs`), tab Aksesori di toko & dressing room.
