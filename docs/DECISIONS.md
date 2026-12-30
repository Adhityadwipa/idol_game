# DECISIONS

Catatan keputusan teknis/desain penting (diisi Claude).

- 2026-11-30: Stack Next.js + PixiJS v8 + Supabase; sprite prosedural 24×32 dengan override PNG; semua nama fiktif.
- 2026-11-30: Repo `idol_game` dipakai sebagai root proyek K-Agency Story; prototipe lama dipindah ke `starlight/`.
- 2026-11-30: Pakaian tidak digambar sebagai grid per frame, melainkan bentuk berparameter yang digambar di atas segmen tubuh dari tabel anchor (`src/sprites/body/anchors.ts`). Dengan begitu 1 definisi baju otomatis mengikuti 71 frame animasi. Emote, ikon, dan rambut tetap berupa template grid karakter (rambut dihasilkan kode lalu disimpan sebagai grid) sehingga bisa di-override PNG per id.
- 2026-11-30: Override PNG dimuat lewat `public/sprites/overrides/manifest.json` yang dibuat otomatis oleh `scripts/overrides-manifest.mjs` saat `pnpm dev`/`pnpm build`, agar browser tidak meminta file yang tidak ada.
- 2026-11-30: Warna pakaian: atasan = primary, bawahan = secondary, sepatu = secondary digelapkan, aksesori = secondary. Motif pattern di atasan (dan rok).
- 2026-11-30: Animasi `sleep` digambar sebagai tertidur duduk (frame 24×32 tidak muat untuk posisi berbaring); adegan asrama di Fase 3 bisa memakai sprite kasur terpisah.
- 2026-11-30: Font Pixelify Sans di-self-host lewat `@fontsource/pixelify-sans` (file woff2 ikut dibundel, tanpa CDN). Ligatur dimatikan karena glyph "fi" font ini terbaca seperti "A".
- 2026-11-30: Halaman `/dev/*` aktif di mode development, atau di build produksi bila `NEXT_PUBLIC_ENABLE_DEV_PAGES=1` (untuk review online).
- 2026-11-30: Engine ditulis sekali untuk semua fase (`src/engine`), UI menyusul per fase. Mode lokal menjalankan engine di browser; mode Supabase menjalankan engine yang sama di route handler (server otoritatif).
- 2026-11-30: Skor music show memakai akar kuadrat (diminishing returns) agar poin siaran & SNS bermakna bagi grup menengah; fans dibatasi kejenuhan pasar (`saturation`, `GENERAL_CAP`) untuk mencegah inflasi eksponensial.
- 2026-11-30: Penalti persaingan hanya menghitung comeback kuat (skor > 55) di minggu yang sama (±1 minggu ×0,2).
- 2026-11-30: Nama panggung unik per agensi (boleh sama antar agensi, seperti industri nyata).

- 2026-11-30: Tata letak game diubah ke bingkai ponsel portrait (HUD atas, dok bawah, menu sebagai panel popup) atas permintaan pemilik. Semua aset tetap orisinal/prosedural.
- 2026-11-30: Waktu berjalan otomatis di klien hanya mengirim aksi `advance_week` (server tetap otoritatif; batas 2 aksi/detik aman untuk kecepatan 4 dtk/minggu).
- 2026-11-30: Harga tiket konser = pengali 0,6×–1,6×; permintaan ∝ (1/pengali)^1,4, loyalitas fans turun bila tiket mahal. Perkiraan ditampilkan sebelum memesan (menghindari K-tabel: angka tersembunyi).
- 2026-11-30: PixiJS `app.destroy` memakai `releaseGlobalResources: false` agar kanvas gedung yang tetap hidup tidak rusak saat kanvas lain ditutup.
- 2026-11-30: Survival show memakai suara fans kumulatif per episode (skill misi, screen time, visual/karisma, reputasi agensi, efek center) agar peringkat bisa naik-turun; dukungan promosi pemain memberi pengali suara terbatas (×1,08–1,3) dengan biaya per episode yang terlihat.
- 2026-11-30: Award perorangan untuk idol NPC memakai "karya tersirat" dari stat (mis. acting ≥ 50 = main drama) karena NPC tidak menerima tawaran; idol pemain dihitung dari pekerjaan nyata tahun itu (year_works).
- 2026-11-30: Riwayat mingguan (rank, MV) hanya disimpan untuk rilis pemain agar save tetap kecil.
- 2026-12-01: Brand ambassador memakai brand fiktif (bukan merek nyata seperti yang diminta) sesuai aturan proyek "semua nama fiktif, tanpa aset berhak cipta"; logo digambar prosedural dari bentuk + monogram.
- 2026-12-01: Waktu default manual (maju per minggu lewat tombol) atas permintaan pemilik; mode otomatis disimpan sebagai opsi.
- 2026-12-01: Gacha memakai uang dalam game (tanpa uang asli), peluang ditampilkan jelas + pity agar adil; RNG deterministik dari seed + jumlah tarikan.
- 2026-12-01: Outfit tambahan dibuat dari kombinasi template sprite yang sudah ada + palet baru (generator deterministik), bukan template baru, agar konsisten dengan renderer.
- 2026-12-01: Tidak hadir di upacara award menurunkan skor nominasi pemain ×0,8 (artis yang hadir lebih diutamakan) agar pilihan undangan bermakna.
- 2026-12-01: Gaya karakter diubah ke chibi (kepala 14×12, mata 3×4, ahoge) atas permintaan pemilik; tetap prosedural di frame 24×32 agar semua outfit, animasi, dan adegan tetap kompatibel. Offset aksesori kepala dipetakan proporsional (×13/11) ke kepala baru.
- 2026-12-01: "Grup fokus" maks 2 (permintaan pemilik agar layar tidak penuh): idol debut yang semua grupnya bukan fokus dibekukan (tak latihan, tak tampil, aksi grup ditolak `err.notFocus`), tapi rilisannya tetap di chart. Bila belum dipilih, 2 grup pertama otomatis fokus. Anggota grup proyek yang dikelola penyelenggara juga "diam" (sedang bertugas di luar).
- 2026-12-01: Anggota grup proyek dari agensi lain dipinjamkan (`loan_from`) selama kontrak lalu dikembalikan; kontrak lanjutan sebagai trainee dengan biaya tetap ₩30 jt.
- 2026-12-01: Tur agensi boleh mengikutsertakan semua grup aktif (termasuk grup non-fokus) karena merupakan acara seluruh agensi; tur dunia & konser tetap hanya untuk grup fokus.
- 2026-12-01: Artis luar negeri kolab disimpan sebagai grup berstatus hiatus di agensi tersembunyi "Global Partners" (tier `overseas`) agar punya sprite & fans, tanpa ikut simulasi NPC, chart, award, atau peta kota.
- 2026-12-01: Permintaan menambah grup/artis nyata dengan nama diplesetkan TIDAK diterapkan — melanggar aturan proyek "semua nama fiktif, jangan memakai nama idol/agensi nyata" (parodi nama tetap merujuk orang/merek nyata). Sebagai gantinya ditambahkan grup "legenda" fiktif ber-fandom raksasa dan lebih banyak grup/solo fiktif.
- 2026-12-02: "Chart billboard global" dibuat dengan nama fiktif "Skyline Global 200" (tidak memakai merek chart nyata, sesuai aturan proyek).
- 2026-12-02: Kolab internal (agensi sendiri) selalu diterima dan tidak dibagi hasil; featuring internal ber-fee simbolis ₩1 jt agar tetap ada keputusan tapi tidak menjadi pilihan gratis tanpa batas.
- 2026-12-02: Hasil kegiatan memakai metrik berbeda per media (eksemplar, rating %, penonton, penayangan, pendengar, penjualan) agar terasa nyata; tingkat hasil memengaruhi fame (×0,6–×1,8) sehingga skill & mood berarti. Nama majalah/drama/film/acara semuanya fiktif.
- 2026-12-02: Grade artis memakai huruf F, D, C, B, A, S, SS (tanpa E/SSS, sesuai permintaan) dan sengaja menahan grup tanpa rilisan di sekitar B agar hasil rilisan tetap penting.
- 2026-12-03: Negosiasi perpanjangan grup proyek bersifat deterministik (RNG seed per minggu/agensi/percobaan) dan dibatasi 2 tawaran balik per agensi agar tidak bisa di-'spam' sampai berhasil.
- Baju default idol tanpa outfit kini dipilih dari hash penampilan (practiceOutfit), bukan satu seragam per gender, agar trainee tidak tampak kembar. Murni visual; tidak menyentuh save.
- Kesulitan dinaikkan lewat dua pengali khusus pemain (player_income_mult, player_gain_mult) agar NPC tetap tumbuh normal → persaingan lebih ketat tanpa mengubah dunia NPC. Uji bot 2 tahun: fans ±200–370rb (sebelumnya 500–670rb), uang ±0,45 M (sebelumnya 1,3 M).
- Agensi C-pop memakai tier 'foreign' + field baru Agency.home='CN' (bukan tier baru) agar semua logika tier lama tetap berlaku.

## Karakter PNG pemilik menggantikan sprite prosedural (Des 2026)
- Pemilik meminta karakter persis seperti sheet referensinya; VISUAL_ASSET_SPEC melarang menggambar ulang. Sprite dipotong dari sheet (bukan digambar) dan dipakai apa adanya.
- Ukuran: 48×64 piksel dengan `PixelBuffer.res = 2` sehingga ukuran logis 24×32 (tata letak adegan tidak berubah). PixiJS dirender di resolution 2 agar detail 2× terlihat. Spec menyebut 32×48; karakter di sheet ±50 px tinggi, jadi 60 px tinggi menjaga detail tanpa smoothing.
- Variasi idol: warna rambut & kulit dipetakan per piksel (luminans relatif) — bentuk, outline, pakaian tidak diubah. Gaya rambut, bentuk mata, makeup, aksesori, ekspresi belum dari PNG (sheet layer terpisah belum bisa dipotong andal).

## Manajer artis (V2.9)
- Grup Fokus tetap maks 2 (dikerjakan sendiri & tampil di gedung). Grup lain tidak lagi "diam" bila punya manajer (`isFrozenIdol` vs `isUnfocusedIdol`).
- Comeback/debut dan rencana promosi selalu butuh persetujuan; latihan, 7 tahap produksi, dan tawaran job untuk grup itu diputuskan manajer. Anggaran & jeda di `balance.manager`.

## Konser label & keseimbangan manajer (V3.0)
- Pemain menanggung biaya; rekanan menerima 70% dari porsi pendapatan yang dibawa fans grupnya (`concert.label_partner_share`), jeda `label_gap` 12 minggu.
- Simulasi 96 minggu × 3 seed, 1 grup, semua proposal disetujui, modal ₩800 jt: ★1 ≈ ₩1,3–2,0 M, ★2 ≈ ₩2,2–3,0 M, ★3 ≈ ₩2,8–3,5 M; tidak ada yang bangkrut, jadi angka gaji/anggaran tidak diubah.

## Berita, keluar grup & kehendak agensi label (V3.2)
- Artikel dibuat dari `post(kind: 'news')`, `pushNews`, dan skandal, jadi satu kejadian = satu sumber. Skandal ditanggapi lewat event Kotak Masuk yang sama. Berita sejenis artis lain maks 2/minggu; gosip artis kita paling sering tiap 3 minggu (`balance.news`).
- Saham < 51% tidak otomatis masuk label; peluang ajakan ditampilkan di tombol. Jawaban (label/konser label) berlaku 8 minggu. Permintaan maks 2 sekaligus, peluang 18%/minggu (`balance.label`).
- Keluar member: fans inti turun sesuai porsi member × 60% + 5%. Bubar: semua fans grup hilang, 10% fans inti ikut proyek lain anggotanya. Grup proyek tidak bisa dibubarkan (terikat kontrak).

## Dunia Idol (V3.3)
- 13 fitur dikumpulkan di satu halaman; hanya lelang yang memunculkan pop-up (sekali, ada "Nanti"), sisanya lencana angka, supaya tidak ramai.
- Semua state di `state.hub` (opsional, save lama aman). Idol yang pernah debut lalu keluar berstatus `retired` dan tidak dihapus peringkas data, agar bisa jadi alumni/reuni.
- Kode teman (`KAS1.` + base64 JSON) divalidasi Zod ketat; fans dibatasi maksimal sebesar grup terbesar di dunia penerima.
- Warisan tidak pernah menimpa save: dihitung dari slot lama (di server pada mode akun) saat membuat save baru. Batas modal 500 jt dan reputasi +20.
- Angka ada di `balance.hub`; efek ekonomi jangka panjang belum disimulasikan khusus.

## Dunia Idol tahap 2 (V3.4)
- Tidak ada pop-up baru. Lencana hanya untuk hal yang punya batas waktu atau menunggu pilihan: lagu tertidur, telepon radio, sayembara, kapsul siap dibuka.
- Lagu berlapis menambah skor rilis maksimal +4 dan hanya sebelum rilis. Di rekap mingguan hanya lagu yang aransemennya disimpan pemain yang berbunyi, mengikuti volume efek suara.
- "Bagaimana jika" tidak menyentuh data grup asli; hadiahnya kecil (EXP atau mood).
- Kartu foto memotret wajah dan kostum panggung saat rilis. Maksimal 14 set; set terlama tanpa kartu dilepas lebih dulu. Kode kartu (`KAC1.`) divalidasi Zod. Tanpa server bersama, kode yang sama bisa dipakai lebih dari satu teman.
- Murid kelas anak hanya berupa nama, wajah, dan kemajuan; baru menjadi idol (kandidat) saat lulus di usia 14+.
- Landmark kota dihitung dari keadaan save, tidak disimpan.

## V3.5
- Ruang rias, manajer, lounge, dan panggung latihan hanya hiasan (terbuka menurut level agensi), tidak memengaruhi simulasi.
- Angka memakai Jersey 10 (OFL) lewat `unicode-range`, karena 2/8 dan 5/S di Pixelify Sans mudah tertukar.
- Layar "Minggu sukses" memakai angka asli minggu itu (selisih fans grup sendiri dan `money_delta`); komentar fans hanya hiasan.

## V3.6
- Racikan atelier gratis. Bonus kostum toko tidak berubah; memilih kostum harian dari toko menghapus racikan, memilih kostum panggung mengembalikan panggung ke kostum toko.
- Tubuh dasar 24×32 tidak berubah. Hiasan memakai `PixelBuffer.pad` (9 px kiri-kanan, 12 px atas) sehingga jangkar kaki dan tata letak tetap; potret wajah tidak memuat hiasan punggung.
- Grup lama tetap memakai lightstick bawaan sampai desain atelier disimpan (`Group.stick`). `official_colors` kini boleh tiga warna.
- Gaya Cool/Cute/Pure/Sexy berasal dari kata kunci nama potongan (`flavors`), satu poin per potongan. Di tahap 5 produksi pemain memilih konsep visual; nilai visual rilisan berubah −4 sampai +14 (`comeback.look`), tergantung kelengkapan poin dan kecocokan dengan konsep lagu (`concepts`). Manajer memilih yang terbaik otomatis; NPC tidak memakainya.
- Gaya Sexy hanya untuk member 18+: potongannya tidak ditawarkan di atelier, poinnya tidak dihitung, dan konsep visual Sexy terkunci bila ada member di bawah umur. Divalidasi di engine.

## V3.8
- Identitas era dan kotak album tersimpan di grup (`Group.era`, `Group.box`) dan disalin ke rilisan saat rilis, jadi sampul dan lemari album lama tidak berubah. Era menambah skor rilisan paling banyak 3; menu grup, panggung, dan tiket langsung ikut era yang sekarang.
- Kotak album: isi mewah menaikkan penjualan, biayanya mengurangi untung per album (semua isi: sekitar +34% minat, untung per album seperempatnya). Kartu foto menaikkan penjualan mingguan 20%.
- Konser tanpa setlist berjalan seperti sebelumnya (pengali 1); setlist memberi pengali 0,85–1,2 untuk fans baru dan merch.
- Duel dengan taruhan kontrak butuh konfirmasi, menolak trainee yang sudah di grup, dan butuh tempat kosong di gedung.
- Hitung mundur rumah terbuka hanya di layar; bocoran yang tertutup dihitung di mesin.

## V3.9
- Enam kejadian ini hanya memberi tanda angka di Dunia Idol, tanpa pop-up, dan kedaluwarsa setelah 3 minggu tanpa hukuman.
- Dinding pesan mengikuti berita agensi sendiri minggu itu. Balasan kiriman pemain memberi fans setelah ditemukan (2 minggu); balasan yang ditulis artis sendiri hanya hiasan.
- Rambut hukuman kembali setelah seminggu, kecuali pemain sudah mengubahnya di salon. `Appearance.baseHair` menyimpan warna asli selama hukuman karena baju bawaan dipilih dari warna rambut.
- Camilan: rasa biasa ditentukan desain dan karisma, rasa aneh hanya viral atau gagal dengan peluang yang ditampilkan. Modal mengikuti ukuran fans, supaya hasil "laku wajar" untung tipis dan gagal selalu rugi.
