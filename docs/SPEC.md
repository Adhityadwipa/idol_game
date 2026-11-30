# K-Agency Story — Spesifikasi Lengkap Game Web Manajemen Idol K-pop

Versi dokumen: 1.0 · 30 November 2026 · Penulis: Made Adhitya Dwipayana
Status: siap dipakai sebagai acuan pembangunan oleh Claude Code (Opus). Game ini adalah game web **pixel art** yang penuh visual.

---

## 0. Cara memakai dokumen ini

- Dokumen ini adalah **satu-satunya sumber kebenaran** (single source of truth) untuk game. Semua angka di sini adalah nilai awal untuk balancing; ubah di file konfigurasi, jangan di-hardcode.
- Bagian 1–3 = konteks dan riset. Bagian 4–16 = aturan game. Bagian 17–19 = teknis web. Bagian 20 = roadmap.
- **Visual pixel art** dijelaskan di `docs/VISUAL_SPEC.md` (wajib untuk semua yang tampil di layar). Urutan kerja ada di `docs/PROGRESS.md`. Aturan kerja AI ada di `CLAUDE.md`.
- Data konten siap impor ada di `data/`: `outfits.json` (1.000 set), `hair.json` (150), `makeup.json` (69), `npc_names.json`, `sprite_templates_index.json`.
- Saat memberi tugas ke AI coding assistant, sebutkan nomor bagiannya, misalnya: "Implementasikan Bagian 8 (Produksi comeback) beserta rumus 8.5, pakai data model Bagian 5."
- Nama agensi, chart, acara TV, dan idol di game **wajib fiktif**. Jangan memakai nama, wajah, logo, atau lagu idol/perusahaan asli.

---

## 1. Ringkasan produk

| Atribut | Nilai |
| --- | --- |
| Nama kerja | K-Agency Story (boleh diganti) |
| Genre | Simulasi manajemen agensi K-pop, single-player dengan dunia NPC hidup; multiplayer musiman opsional |
| Platform | Web (desktop dan HP), bisa dipasang sebagai PWA |
| Akun | Login email + password atau magic link; cloud save |
| Inspirasi | Monthly Idol (2018) dan Monthly Entertainment / "Monthly Idol 2" (2023) dari 608Factory |
| Target pemain | Penggemar K-pop usia 13+, penggemar game manajemen |
| Bahasa | Indonesia, Inggris, Korea (lokalisasi sejak awal) |
| Monetisasi | Premium (bayar sekali) atau gratis + kosmetik saja. Tanpa gacha berbayar, tanpa iklan paksa, tanpa pay-to-win |
| Gaya visual | **Pixel art 2D penuh**: gedung agensi potongan samping, idol chibi 24×32 px yang berjalan dan beranimasi, panggung, konser, kota. UI pixel, mobile-first. Detail: `docs/VISUAL_SPEC.md` |

**Visi:** simulasi agensi K-pop yang terasa seperti industri sungguhan. Keputusan bisnis (lagu, pembagian line, jadwal, kontrak) berdampak pada manusia di dalamnya, dan sebaliknya. Pemain bersaing dengan puluhan agensi dan grup lain di chart, music show, dan award, serta bisa berkolaborasi dengan mereka.

---

## 2. Riset: Monthly Idol 1 & 2

### 2.1 Profil game referensi

| | Monthly Idol (MI1) | Monthly Entertainment (MI2) |
| --- | --- | --- |
| Rilis | Agustus 2018 | 12 Mei 2023 |
| Developer | 608Factory / Sora Ryoo | 608Factory / Sora Ryoo |
| Platform | Android, iOS | Android (7.0+), iOS |
| Model | Gratis, iklan + IAP | Gratis, iklan + IAP, casting bergaya gacha |
| Catatan | Grup punya timeline masing-masing | Semua grup berbagi satu timeline; ada solois, band, trot |

### 2.2 Fitur MI2 (acuan minimum yang harus kita lampaui)

| Sistem | Di MI2 |
| --- | --- |
| Casting trainee | Beberapa jenis casting di shop (gacha). Nama, kebangsaan, umur, gender sudah ditentukan |
| Stat | 7: Vocal, Dance, Rap, ENT, Acting, Lyricism, Composing |
| Trait | 1 trait awal, maks 3 (ditambah dengan Gemstone) |
| Kondisi | HP (turun karena jadwal) dan Passion (naik-turun karena event) |
| Jenis artis | Idol, vokalis, dance singer, rapper, singer-songwriter, band (maks 5), trot (maks 13) |
| Grup | Grup utama + unit |
| Album | Konsep (Cool, Cute, Pure, Sexy) + tema; dekor panggung, ukuran panggung, koreografi, kostum penari latar |
| Skor comeback | Completeness, Awareness, Purchasing power, Trend, Style |
| Tema | Dibuka lewat pencapaian (misal 100 konser sold out) |
| Jadwal | Event, ENT, siaran musik, W-Live; sebaran usia fans berbeda per jadwal |
| Konser | Tiap minggu, 18 region, tur 4 minggu, merchandise |
| Broadcasting | Own Contents dan Create Idol (survival show tahunan, daftar April, maks 3 trainee) |
| Epic Group | 5 pemenang Create Idol, kontrak 6 bulan, 10 sub-quest |
| Fans | Fan point untuk naik rank; fans SNS bereaksi |
| Styling | Rambut, atasan, bawahan, kulit, makeup; item tidak dibedakan gender |
| Agensi | 50 level, EXP terutama dari konser |
| Mata uang | Gold, Diamond, Gemstone |
| Buff | Auto click, speed 2x/skip |

### 2.3 Kekurangan MI1 & MI2 dan solusinya (WAJIB diterapkan)

| # | Kekurangan | Game | Solusi di game kita | Bagian terkait |
| --- | --- | --- | --- | --- |
| K1 | Terlalu rumit di awal, terlalu banyak ikon | MI1, MI2 | Fitur dibuka bertahap per level agensi; tutorial kontekstual; tooltip di setiap angka | 15.3 |
| K2 | Game berhenti saat ditutup (timer album, HP tidak pulih) | MI1 | Perhitungan progres offline di server + ringkasan "selama kamu pergi" | 4.3 |
| K3 | Progres hilang karena crash/update; gagal dibuka di HP tertentu | MI1, MI2 | Cloud save per akun, autosave tiap aksi, snapshot harian untuk rollback; web tanpa instalasi | 17 |
| K4 | Bug (timer latihan, riwayat hilang, bahasa berganti EN/KR sendiri) | MI1, MI2 | Logika game murni dan teruji (unit test), bahasa disimpan di profil, tombol lapor bug | 18.4 |
| K5 | Ikon kecil tak responsif, font kecil, pixel baju sulit dilihat, warna makeup tanpa label | MI1, MI2 | Target sentuh ≥ 44 px, ukuran teks bisa diatur, preview outfit bisa di-zoom, semua item berlabel nama warna | 13, 15 |
| K6 | Terjemahan tidak lengkap | MI1 | Semua teks di file i18n, tidak ada string hardcode | 18.4 |
| K7 | Iklan muncul sendiri, IAP kosmetik sangat mahal | MI1, MI2 | Tanpa iklan paksa; kosmetik harga wajar; semua outfit bisa didapat lewat gameplay | 13.5 |
| K8 | Casting gacha | MI2 | Scouting + audisi; potensi terungkap bertahap; tanpa mata uang berbayar | 6.1 |
| K9 | Kehabisan konten di endgame, bangunan akhir terlalu mahal | MI1 | Dunia NPC dinamis, target jangka panjang, sandbox, musim online | 11, 20 |
| K10 | Gameplay repetitif | MI2 | Tren berubah, rival, skandal, keputusan bertrade-off | 8, 10, 11 |
| K11 | Survival show hampir mustahil karena batas waktu voting | MI1 | Hasil dihitung dari stat, screen time, strategi | 9.6 |
| K12 | Hanya 2 anggota terpopuler dapat aktivitas solo | MI1 | Semua anggota bisa dapat tawaran | 9.4 |
| K13 | Tidak bisa atur posisi (hanya center) / format rilis | MI1 | Posisi lengkap, pembagian line, format single/EP/full/repackage | 7, 8 |
| K14 | Rank skill dan rank fans digabung | MI1 | Dua rank terpisah: Skill Rank dan Fame Rank | 6.6 |
| K15 | Cara kerja tidak jelas (fungsi asisten, cara masuk chart) | MI1 | Panel "Kenapa?" berisi rincian skor | 8.6 |
| K16 | Minigame tidak adil | MI1 | Minigame opsional, bisa auto berdasarkan stat | 9.7 |
| K17 | Menunggu tim lain saat produksi; tidak ada simpan coordi | MI1 | Tombol skip, preset outfit per grup | 13.4 |
| K18 | Pemain minta kolab, grup campuran, skandal nyata, detail idol | MI1 | Bagian 6, 10, 11, 12 | — |
| K19 | Pilihan baju terbatas bila banyak idol satu gender | MI2 | ~1.000 set outfit unisex + item modular; update musiman | 13, `data/outfits.json` |

---

## 3. Pilar desain & core loop

1. **Idol sebagai manusia** — stat, kepribadian, relasi, kesehatan mental.
2. **Industri yang hidup** — chart, music show, award, 15–25 agensi NPC, kalender yang bergerak tanpa menunggu pemain.
3. **Keputusan dengan trade-off** — tidak ada pilihan yang selalu benar.
4. **Mudah dipelajari, dalam dikuasai** — fitur dibuka bertahap.

**Core loop (diulang tiap comeback, ±2–3 bulan dalam game):**

```
Rekrut & latih → Bentuk grup & debut → Produksi comeback → Rilis & promosi
      ↑                                                            ↓
Uang & upgrade agensi  ←──────────────  Chart, trofi & fans  ←──────┘
        (tiap minggu: jadwal, stres, event, skandal, rival)
```

---

## 4. Waktu & simulasi

### 4.1 Satuan waktu
- 1 giliran = 1 minggu. 4 minggu = 1 bulan, 12 bulan = 1 tahun (48 minggu/tahun agar sederhana).
- Pemain menekan **"Minggu berikutnya"** setelah mengatur aktivitas. Semua grup (pemain dan NPC) disimulasikan di timeline yang sama.
- Game dimulai Minggu 1, Januari, Tahun 1.

### 4.2 Urutan resolusi tiap minggu (server)
1. Terapkan aktivitas pemain (latihan, jadwal, produksi).
2. Update kondisi idol (stamina, stres, mood, kesehatan).
3. Proses event acak berbasis kondisi (Bagian 12).
4. Simulasi agensi NPC (Bagian 11).
5. Hitung chart harian ×7 lalu chart mingguan (Bagian 9.1).
6. Music show minggu itu (9.2).
7. Update fans, SNS feed, berita.
8. Keuangan mingguan; tutup bulan bila minggu ke-4 (gaji, laporan, evaluasi trainee).
9. Cek pencapaian, unlock fitur, tema, outfit.
10. Simpan state + log.

### 4.3 Progres offline (solusi K2)
- Aktivitas real-time yang opsional (misal "latihan intensif 30 menit", "penjualan pre-order") menyimpan `started_at` dan `duration`. Saat pemain kembali, server menghitung `now - started_at` dan menerapkan hasilnya. Tidak perlu server aktif terus.
- Stamina pulih real-time: +5 per 30 menit nyata, maks 100 (bisa dimatikan di opsi untuk pemain yang ingin murni berbasis giliran).
- Saat login, tampilkan modal **"Selama kamu pergi"**: ringkasan perubahan.

### 4.4 Determinisme
- Setiap save punya `rng_seed`. RNG per minggu = hash(seed, week_index, domain). Refresh tidak mengubah hasil (anti save-scumming), dan bug bisa direproduksi.

---

## 5. Data model (TypeScript, acuan)

```ts
type ID = string;

interface Agency {
  id: ID; owner_user_id: ID | null;       // null = NPC
  name: string; tier: 'big' | 'mid' | 'small' | 'foreign' | 'player';
  personality?: 'aggressive' | 'perfectionist' | 'opportunist' | 'specialist';
  specialty_concepts?: Concept[];
  money: number; reputation: number;       // 0–100
  level: number; exp: number;
  facilities: Record<FacilityType, number>; // level 0–5
  founded_week: number; bankrupt: boolean;
}

interface Idol {
  id: ID; agency_id: ID; group_ids: ID[];
  name: string; stage_name: string; birth_date: string; nationality: string;
  gender: 'female' | 'male' | 'nonbinary';
  status: 'trainee' | 'active' | 'hiatus' | 'military' | 'left' | 'retired';
  stats: Stats; potential: Stats;          // potensi = batas, tersembunyi sebagian
  traits: TraitId[];                       // 2–3
  condition: { stamina: number; stress: number; mood: number; health: number; injury_weeks: number };
  loyalty: number;                         // 0–100
  personal_fame: number;                   // fans pribadi
  public_reputation: number;               // -100..100
  positions: Position[];
  contract: Contract | null;
  appearance: Appearance;                  // kulit, rambut default, tinggi
  equipped_outfit_id?: ID;
}

interface Stats {
  vocal: number; rap: number; dance: number; stage_presence: number;
  songwriting: number; producing: number;
  variety: number; acting: number; mc: number;
  lang_ko: number; lang_ja: number; lang_en: number; lang_zh: number;
  visual: number; charisma: number; fashion: number;
} // semua 0–100

type Position = 'leader' | 'main_vocal' | 'lead_vocal' | 'sub_vocal' | 'main_dancer' | 'lead_dancer'
  | 'main_rapper' | 'lead_rapper' | 'sub_rapper' | 'visual' | 'center' | 'face' | 'maknae';

interface Group {
  id: ID; agency_id: ID; name: string; type: 'group' | 'unit' | 'solo' | 'band' | 'trot' | 'project';
  member_ids: ID[]; fandom_name: string; official_colors: string[];
  debut_week: number | null; status: 'predebut' | 'active' | 'hiatus' | 'disbanded';
  identity_concept: Concept; fame: number; fans: FanBase; rivals: ID[];
  trophies: number; releases: ID[];
}

interface FanBase { general: number; casual: number; core: number;
  by_member: Record<ID, number>; by_country: Record<string, number>;
  by_age: { '10s': number; '20s': number; '30s': number; '40s': number; '50s': number };
  loyalty: number; mood: number; }

interface Release {
  id: ID; group_id: ID; format: 'digital_single' | 'single' | 'mini' | 'full' | 'repackage' | 'ost' | 'japanese';
  title: string; tracks: Track[]; concept: Concept; theme: ThemeId;
  release_week: number; score: ComebackScore; physical_sales: number; total_streams: number;
  mv: { director_tier: number; budget: number; views: number };
  collab_id?: ID;
}

interface Track { id: ID; title: string; genre: Genre; demo_quality: number; hook: number;
  composer_id: ID; line_distribution: Record<ID, number>; } // persen per idol, total 100

interface Contract { type: 'trainee' | 'standard' | 'renewal' | 'project';
  start_week: number; length_weeks: number; agency_share: number; // 0.5–0.9
  debt: number; salary: number; }

interface Collab { id: ID; type: CollabType; proposer_agency: ID; partner_agency: ID;
  group_ids: ID[]; member_ids: ID[]; profit_split: number; cost_split: number;
  status: 'proposed' | 'countered' | 'accepted' | 'rejected' | 'in_production' | 'released';
  result?: CollabResult; }

interface OutfitSet { id: ID; name: string; concept: Concept; usage: Usage; season?: string;
  palette: string[]; material: string; pieces: { top: string; bottom: string; shoes: string; accessory: string };
  silhouette: 'feminine' | 'masculine' | 'unisex'; rarity: Rarity; price: number;
  unlock: Unlock; bonus: { concept_points: number; look_points: number }; }
```

---

## 6. Trainee & idol

### 6.1 Rekrutmen (tanpa gacha)
| Jalur | Biaya | Kandidat | Catatan |
| --- | --- | --- | --- |
| Audisi terbuka (per kota) | 2 jt/pelaksanaan | 6–10 | Kualitas acak menurut reputasi agensi |
| Street casting | 0,5 jt | 1–3 | Visual cenderung tinggi |
| SNS / cover YouTube | 1 jt | 2–4 | Vocal/dance tinggi, fans awal kecil |
| Global audition | 10 jt | 8–12 | Buka pasar asing, bahasa asing |
| Transfer agensi lain | Negosiasi | 1 | Sudah terlatih, mahal |
| Survival show | Gratis | — | Lihat 9.6 |

- Potensi: setiap stat punya batas `potential`. Saat direkrut, potensi tampil sebagai rentang (misal "Vocal 60–85"). Rentang menyempit tiap evaluasi bulanan.
- Biaya trainee: 0,8 jt/bulan (asrama, makan, les). Dicatat sebagai **utang trainee** yang dibayar dari penghasilan setelah debut.

### 6.2 Stat & latihan
- Skala 0–100. Kenaikan mingguan per sesi latihan:
  `gain = base(2.0) × talent_mult(0.6–1.6) × trainer_mult(1.0 + 0.1×trainer_level) × facility_mult(1.0 + 0.08×room_level) × (1 - stat/potential)^1.5 × condition_mult`
  - `condition_mult = 1.0` bila stres < 60; 0.7 bila 60–80; 0.4 bila > 80.
- Visual hanya naik lewat styling/diet sehat, maks +5 dari nilai awal. Charisma naik pelan dari panggung.
- Tiap sesi latihan: stamina −10, stres +4 (dikurangi trait).

### 6.3 Kondisi
| Kondisi | Turun/naik karena | Ambang & efek |
| --- | --- | --- |
| Stamina 0–100 | Jadwal, latihan; pulih saat istirahat | < 20: performa ×0.7; < 5: peluang cedera 15%/minggu |
| Stres 0–100 | Jadwal padat, kritik, konflik, skandal | > 70: peluang burnout 5%/minggu; > 90: hiatus wajib |
| Mood 0–100 | Hasil comeback, relasi, libur | Memengaruhi performa ±10% |
| Kesehatan 0–100 | Cedera, diet ekstrem | < 40: tidak bisa tampil |
| Loyalitas 0–100 | Gaji, keadilan line, perhatian | Menentukan perpanjangan kontrak |

Aksi pemulihan: libur (stres −20), konselor (stres −15, butuh ruang konseling), liburan grup (mood +20, biaya), kurangi jadwal.

### 6.4 Trait (pilih 2–3 per idol)
| Trait | Efek |
| --- | --- |
| Perfeksionis | Latihan +15%, stres dari kritik +50% |
| Ceria | Stres −20%, variety +10% |
| Introvert | Variety −15%, songwriting +10% |
| Ambisius | Latihan +10%, iri bila tidak jadi center |
| Mood maker | Chemistry grup +10 |
| Pemberontak | Peluang konflik dengan agensi +, karisma +10 |
| Fan-friendly | Loyalitas fans pribadi +20% |
| Ceroboh di SNS | Peluang blunder live 3%/live |
| Pekerja keras | Stamina habis −20% lebih lambat |
| Rapuh | Peluang cedera +50% |
| Multitalenta | Potensi semua stat +5 |
| Pemimpin alami | Bonus leader: stres grup −10% |
| Foodie | Variety +5, risiko kritik berat badan |
| Penulis lirik | Songwriting gain +30% |
| Bintang panggung | Stage presence +10 saat konser |

### 6.5 Posisi & relasi
- Posisi menentukan pembagian line default dan screen time. Center = screen time terbesar.
- Matriks relasi per pasangan anggota: −100..100. Berubah karena: kamar asrama sama (+2/minggu bila cocok), selisih line > 20% (−5 per comeback untuk yang dirugikan), event, kolab. Chemistry grup = rata-rata relasi; menambah skor performa hingga ±8.

### 6.6 Dua rank terpisah (solusi K14)
- **Skill Rank**: dari rata-rata stat musik + media → F, E, D, C, B, A, S, SS, SSS.
- **Fame Rank**: dari fans + reputasi → Rookie, Rising, Popular, Top, Legend.

### 6.7 Evaluasi bulanan trainee
Minggu ke-4 tiap bulan: skor = rata-rata vocal/dance/rap/stage + random(−5..5). Peringkat internal ditampilkan. Trainee peringkat bawah 3 bulan berturut-turut: loyalitas −15 dan peluang keluar 20%.

---

## 7. Grup & debut

- Ukuran: solo, duo, 3–5, 6–9, 10–13. Jenis: group, unit, solo, band (maks 5, butuh posisi instrumen), trot (maks 13).
- Grup campuran (mixed) diperbolehkan.
- Saat membentuk: nama grup, nama fandom, 1–2 warna resmi, konsep identitas, logo (pilih dari template), lightstick (pilih bentuk).
- Pre-debut (opsional, 4–12 minggu): cover video, reality show, trainee showcase → fans awal 500–20.000 tergantung kualitas.
- Syarat debut: minimal 1 lagu + MV + agensi level ≥ 2.
- Rookie: tahun debut berhak masuk kategori Rookie of the Year.
- Siklus hidup grup: predebut → rookie (tahun 1) → rising → peak → declining → renewal/disband (tahun 7).

---

## 8. Produksi comeback

### 8.1 Tahapan (masing-masing butuh minggu dan biaya)
| # | Tahap | Waktu | Biaya awal | Keputusan |
| --- | --- | --- | --- | --- |
| 1 | A&R / pilih lagu | 1–2 mg | 1–30 jt per demo | Beli demo (genre, kualitas, hook) dari komposer NPC atau anggota |
| 2 | Konsep & tema | 1 mg | — | Konsep + tema, cek tren pasar |
| 3 | Rekaman | 1–2 mg | 3 jt | Pembagian line per anggota (total 100%) |
| 4 | Koreografi | 2 mg | 2–20 jt | Kesulitan 1–5; point dance |
| 5 | Visual & album fisik | 1–2 mg | 5–40 jt | Stylist, outfit, versi album, photocard |
| 6 | MV | 1–2 mg | 10–200 jt | Sutradara (tier 1–5), lokasi |
| 7 | Pra-rilis | 1–2 mg | 1–10 jt | Teaser, highlight medley, challenge |
| 8 | Promosi | 2–4 mg | — | Music show, variety, fansign |

Tahap 1–7 bisa tumpang tindih; total minimal 6 minggu, ideal 8–10.

### 8.2 Format rilis
| Format | Lagu | Biaya produksi ×| Jarak minimal ke rilis berikut | Catatan |
| --- | --- | --- | --- | --- |
| Digital single | 1–2 | 0.5 | 4 mg | Tidak ada penjualan fisik |
| Single album | 2–3 | 0.8 | 6 mg | |
| Mini (EP) | 4–7 | 1.0 | 8 mg | Standar |
| Full album | 8–14 | 1.8 | 16 mg | Bonus award Album of the Year |
| Repackage | +2–4 | 0.6 | 4 mg setelah full | Memperpanjang promosi |
| OST | 1 | 0.3 | — | Butuh tawaran drama |
| Japanese | 3–6 | 1.2 | 8 mg | Butuh lang_ja ≥ 40 rata-rata |

### 8.3 Konsep & tema
- Konsep (12): Girl/Boy Crush, Fresh, Pure, Cute, Elegant, Dark, Retro, Y2K, Hip-hop, Fantasy, Sporty, Classic. (+Trot, Rock untuk tipe khusus.)
- Tema lirik (40+): Cinta pertama, Perpisahan, Percaya diri, Pemberontakan, Persahabatan, Mimpi, Musim panas, Musim dingin, Kerinduan, Pesta, Malam kota, Perjalanan, Fans, Pengakuan, Cemburu, Harapan, dll. Sebagian dibuka lewat pencapaian (seperti MI2).
- Matriks kecocokan konsep × tema: −2..+2. Pasangan buruk memunculkan peringatan produser.
- **Tren pasar**: tiap negara punya vektor bobot konsep dan genre yang bergeser tiap 8–16 minggu; NPC besar bisa memicu tren.

### 8.4 Genre lagu
Dance-pop, EDM, Hip-hop, R&B, Ballad, Rock/Band, Synth-pop, Moombahton, Afrobeat, Jersey club, House, Trot, City pop, Funk, Acoustic.

### 8.5 Rumus skor comeback (0–100)
```
song      = 0.55*demo_quality + 0.20*hook + 0.25*weighted_avg(vocal, rap by line_distribution)
perform   = avg(dance, stage_presence of members) * diff_mult + chemistry_bonus(−8..+8)
            diff_mult = 0.85 + 0.06*choreo_difficulty   (1–5)
visual    = 0.35*concept_fit + 0.35*styling_score + 0.30*mv_quality
            styling_score = rata-rata (outfit.concept_points cocok konsep + look_points) dinormalisasi 0–100
trend     = 50 + 25*trend_match(market) + 10*theme_fit   (dibatasi 0–100)
fandom    = 100 * (1 - exp(-core_fans / 50_000))
buzz      = clamp(viral_events + variety_exposure - scandal_penalty, 0, 100)
competition_penalty = 0..15  (jumlah & kekuatan comeback lain di minggu sama)

score = 0.25*song + 0.20*perform + 0.15*visual + 0.15*trend + 0.15*fandom + 0.10*buzz - competition_penalty
```
Grade: <40 D, 40–54 C, 55–64 B, 65–74 A, 75–84 S, 85–92 SS, ≥93 SSS.

### 8.6 Panel "Kenapa?" (solusi K15)
Setelah rilis, tampilkan breakdown tiap komponen + saran ("Line distribution timpang: −4 chemistry").

---

## 9. Promosi, chart, music show, award

### 9.1 Chart (nama fiktif)
| Chart (fiktif) | Inspirasi | Ukuran | Update |
| --- | --- | --- | --- |
| MelodyOn Top 100 | Melon | Streaming domestik | Harian & real-time |
| Cirque Album Chart | Circle | Penjualan fisik | Mingguan |
| HanSales | Hanteo | Penjualan minggu pertama | Real-time minggu 1 |
| Global Hot 200 | Billboard | Global | Mingguan |
| Oriko Weekly | Oricon | Jepang | Mingguan |
| StreamWorld Global | Spotify | Streaming global | Harian |

Streaming harian lagu:
```
streams_day = (fans_total*0.6 + general_public*buzz/100) * score/100 * decay(day) * market_factor
decay(day) = 0.97^day  (lagu bagus: 0.985^day; viral reversal: reset decay)
```
Penjualan fisik minggu pertama = `core_fans * 0.9 * album_versions_factor * (0.6 + score/250)`.
Pencapaian: Perfect All-Kill (#1 di semua chart harian), Million seller, Chart reverse (masuk 10 besar setelah ≥ 8 minggu).

### 9.2 Music show mingguan (fiktif)
| Acara | Hari | Rumus skor |
| --- | --- | --- |
| "Pop Pulse" | Jumat | digital 60, fisik 10, siaran 20, SNS 10 |
| "Show Stage" | Selasa | digital 45, fisik 15, siaran 10, vote 30 |
| "M! Live" | Kamis | digital 45, fisik 15, vote 20, siaran 20 |
| "Sunday Stage" | Minggu | digital 55, fisik 5, SNS 30, vote 10 |
| "Champion Hour" | Rabu | digital 40, fisik 20, vote 40 |

- Pemain memilih acara yang dihadiri (stamina −8 per acara). Tidak hadir = poin siaran 0.
- Pemenang = skor tertinggi di antara semua grup aktif (pemain + NPC). Trofi, encore stage (5% peluang momen viral, 3% blunder).
- Triple crown: menang 3× lagu yang sama di acara yang sama.

### 9.3 Variety & konten
Variety, reality show, web-series, radio, live streaming, challenge video pendek. Anggota dengan variety ≥ 70 bisa jadi "variety star": +general public.

### 9.4 Aktivitas individu (semua anggota, solusi K12)
Drama/film (acting), OST, MC music show (mc ≥ 60), model/brand ambassador (visual + fame), endorsement CF, solo debut, musikal. Tawaran muncul mingguan berbasis stat + popularitas + koneksi agensi.

### 9.5 Musim award (minggu 41–48)
Penghargaan fiktif "Golden Wave Awards", "Seoul Star Music Awards", "Asia Pop Festival". Kategori: Rookie of the Year, Best Group/Solo, Best Dance/Vocal/OST, Song/Album/Artist of the Year (Daesang), Popularity (vote). Nominasi dari skor setahun. Pemain menyiapkan special stage (biaya + latihan) untuk bonus buzz.

### 9.6 Survival show tahunan "Next Debut"
- Pendaftaran minggu 13–16 (April), maks 3 trainee per agensi; NPC juga mengirim trainee (total 60–101 peserta).
- 4 ronde eliminasi (minggu 17–24). Skor peserta = skill 50% + screen time 20% (dipengaruhi trait & variety) + strategi agensi 15% + pemilihan lagu misi 15% + acak kecil. Tidak ada voting berbasis kecepatan klik (solusi K11).
- Top 9–11 debut sebagai project group 1 tahun; agensi pemain mendapat bagian profit sesuai anggota.

### 9.7 Minigame (opsional, solusi K16)
Rhythm practice, sports day ala "Idol Athletics", photocard design, encore singing. Semua bisa "Auto" dengan hasil = stat × 0,9.

### 9.8 Pasar global
| Pasar | Preferensi awal | Syarat buka |
| --- | --- | --- |
| Korea | Seimbang | Default |
| Jepang | Cute, Fresh, Pure, City pop | Lagu versi Jepang, lang_ja |
| Tiongkok | Elegant, Ballad | lang_zh, anggota berbahasa Mandarin |
| Asia Tenggara (ID, TH, PH, VN, MY) | Girl crush, Fresh, Dance-pop | Tur / variety lokal |
| Amerika | Hip-hop, Synth-pop, R&B | Lagu bahasa Inggris, kolab |
| Eropa & Amerika Latin | EDM, Dance-pop | Tur |

---

## 10. Fandom, SNS & krisis

### 10.1 Lapisan fans
| Lapisan | Perilaku | Kontribusi |
| --- | --- | --- |
| Publik umum | Dengar lagu viral | Streaming digital, buzz |
| Casual | Ikuti comeback | Streaming, views |
| Core | Beli album, voting, fansign | Fisik, vote, tiket |
| Bias per anggota | Fokus 1 anggota | Solo, protes line |
| Internasional (per negara) | Selera berbeda | Tur, chart global |

Konversi tiap minggu: general → casual 2% × buzz/100; casual → core 1% × fandom_mood/100. Churn: core −0.5%/minggu tanpa konten, −5% saat skandal berat.

### 10.2 Feed SNS simulasi
Timeline berisi: postingan fans (template + variabel), komentar netizen, artikel berita, trending topic. Pemain bisa posting konten resmi, mengadakan live, membalas fans, membuka fan platform berbayar per anggota (pendapatan bulanan).

### 10.3 Event fans
Fansign, fanmeeting, ulang tahun anggota (fans membuat proyek iklan), anniversary debut, permintaan fans (penuhi → loyalitas +5).

### 10.4 Skandal & krisis
| Skandal | Pemicu (peluang naik bila) | Dampak dasar |
| --- | --- | --- |
| Rumor kencan | Fame tinggi, trait pemberontak | Core −3..−10%, publik netral |
| Blunder saat live | Trait ceroboh SNS, stres tinggi | Reputasi −5..−20 |
| Foto/postingan lama | Acak kecil | Reputasi −10..−30 |
| Tuduhan plagiarisme | Demo murah, genre tren | Skor lagu dicabut, award gugur |
| Konflik internal | Relasi < −40 | Chemistry −, mood − |
| Kebocoran lagu | Keamanan rendah | Buzz +, penjualan − |
| Sasaeng | Fame sangat tinggi | Stres +, biaya keamanan |
| Rumor bullying masa sekolah | Acak sangat kecil | Hiatus bisa wajib |

Respons: Bantah / Minta maaf / Diam / Tuntut hukum (butuh tim legal) / Hiatus. Setiap respons punya efek berbeda per lapisan fans dan peluang "benar/tidak benar" yang tersembunyi. Respons > 1 minggu = dampak ×1.5. Nada penulisan: fokus konsekuensi bisnis dan kesejahteraan idol; tidak menampilkan konten traumatis.

---

## 11. Ekosistem agensi & grup pesaing

### 11.1 Isi dunia awal
| Tingkat | Jumlah | Grup/agensi | Dana awal | Peran |
| --- | --- | --- | --- | --- |
| Big 4 | 4 | 5–8 | 50–200 M | Penguasa chart & award |
| Menengah | 6–8 | 2–4 | 5–30 M | Pesaing langsung |
| Kecil/indie | 6–10 | 1–2 | 0,5–3 M | Kuda hitam, target akuisisi |
| Luar negeri | 2–4 | 1–3 | 10–50 M | Pasar global, kolab |

Total 15–25 agensi, 40–60 grup aktif di awal, dibuat oleh generator dari `data/npc_names.json` dengan seed save; penampilan pixel tiap idol NPC sesuai VISUAL_SPEC §3.5.

### 11.2 Setiap grup NPC
Anggota lengkap (stat, posisi, trait), fandom, warna, diskografi, trofi, kontrak, popularitas per negara, siklus hidup.

### 11.3 AI agensi (tiap minggu)
```
untuk setiap agensi NPC:
  jika grup siap & jarak sejak rilis >= target_gap(personality): rencanakan comeback 8 minggu ke depan
    pilih minggu: aggressive → abaikan pesaing; perfectionist → hindari minggu dengan pesaing kuat;
                  opportunist → ikuti tren saat ini
  tentukan kualitas = f(dana, staf, reputasi) + noise
  jika jumlah trainee < target: rekrut (bersaing dengan pemain untuk kandidat yang sama)
  jika dana < 0 selama 12 minggu: jual kontrak artis / dibeli agensi lain / bangkrut
  proses kontrak berakhir: perpanjang / disband / anggota pindah
  terima atau tolak proposal kolab (Bagian 12)
```
- Comeback NPC diumumkan 4 minggu sebelumnya di Kalender Industri (pemain bisa mengatur strategi).
- Setiap tahun 2–4 agensi NPC mendebutkan grup baru; grup lama bisa disband.

### 11.4 Interaksi pemain
Halaman Industri (daftar agensi/grup/profil), rival resmi (debut tahun sama atau konsep sama), fan war/aliansi, beli/jual kontrak, akuisisi agensi kecil (butuh dana + reputasi), jadi label induk.

### 11.5 Multiplayer musiman (pasca rilis)
Server musim 6–12 bulan nyata: agensi pemain lain hadir di chart bersama; leaderboard mingguan; kolab antar pemain via kontrak di game.

---

## 12. Kolaborasi

| Jenis | Dampak | Biaya/waktu | Syarat |
| --- | --- | --- | --- |
| Lagu feat. | Fans lintas grup, skor chart | 2 mg, bagi royalti | Relasi agensi ≥ 0, kecocokan genre |
| Special unit lintas agensi | Buzz besar, profit dibagi | 6–8 mg | Popularitas setara ±30% |
| Special stage | Views, momen viral | 1 mg | Undangan acara |
| Dance challenge | Buzz cepat | 1 mg, murah | — |
| Variety bersama | Fans casual, relasi lintas grup | 1 mg | Slot acara |
| Kolab produser | Royalti, reputasi produser | 2–3 mg | Songwriting ≥ 70 |
| Joint concert / festival | Biaya turun, penonton naik | 1–4 mg | Popularitas di negara tujuan |
| Kolab luar negeri | Buka pasar | 4 mg | Bahasa, fame global |

**Alur:** pilih grup tujuan → jenis → tawarkan profit/cost split → NPC menerima/menolak/counter → produksi → rilis → laporan.

**Rumus penerimaan NPC:**
```
accept_score = 40 + 0.3*relation + 25*concept_fit + 20*(their_gain_ratio - 1)
             - 30*max(0, (their_fame/your_fame) - 2)   // grup besar enggan, kecuali dibayar
             - 20*(ada comeback mereka ±3 minggu)
terima bila accept_score >= 60; 45–59 → counter offer; < 45 → tolak
```
**Efek:** transfer fans `0.05 * min(fansA, fansB)` ke grup lebih kecil; relasi lintas anggota +15; risiko fan war 10% bila selisih line > 25%; skandal salah satu pihak menyeret skor kolab.

---

## 13. Outfit & styling

### 13.1 Struktur
- **Set outfit** (`data/outfits.json`: 1.000 set, masing-masing dengan field `sprite` untuk dirender pixel; lihat VISUAL_SPEC §3.4) = top + bottom + shoes + accessory + palet warna + material + konsep + kegunaan.
- **Item modular**: rambut (`data/hair.json`), makeup (`data/makeup.json`), plus semua potongan dari set bisa dipakai terpisah (mix & match seperti MI2).
- Semua item **unisex**; atribut `silhouette` hanya informasi gaya.
- Preset coordi tersimpan per idol dan per grup (solusi K17). Warna seragam grup bisa diterapkan otomatis.

### 13.2 Kegunaan (usage) & bonus
| Usage | Dipakai di | Bonus |
| --- | --- | --- |
| Stage | Music show, comeback | concept_points ke skor visual |
| Music Video | Produksi MV | mv_quality +2..+6 |
| Award Ceremony | Musim award | buzz award |
| Airport Fashion | Jadwal perjalanan | fame pribadi, peluang tawaran model |
| Fansign | Fansign/fanmeeting | loyalitas fans |
| Variety | Variety show | variety exposure |
| Practice | Ruang latihan | stamina −10% saat latihan |
| Photoshoot | Pemotretan album/majalah | styling album |
| Concert | Konser/tur | penjualan merch |
| Seasonal | Event musiman | bonus event |

### 13.3 Kelangkaan & cara mendapat
| Rarity | Porsi | Harga (Gold) | concept_points | Cara dapat |
| --- | --- | --- | --- | --- |
| Common | 50% | 50–200 rb | 5–12 | Toko |
| Rare | 30% | 300–900 rb | 12–20 | Toko, misi |
| Epic | 15% | 1–3 jt | 20–28 | Pencapaian, event, award |
| Legendary | 5% | — | 28–35 | Trofi, kolab, award besar, musim |

Tidak ada outfit yang hanya bisa dibeli dengan uang nyata (solusi K7).

### 13.4 UI dressing room
Preview besar dengan zoom 1×–4×, filter (konsep, warna, usage, rarity, sudah dimiliki), label nama warna di setiap swatch, bandingkan 2 outfit, simpan preset, "terapkan ke semua anggota".

### 13.5 Update konten
Target +12–18 set per bulan nyata (setara ritme update MI1), dirilis sebagai data, bukan kode.

---

## 14. Agensi, keuangan, staf, fasilitas, kontrak

### 14.1 Staf
| Peran | Gaji/bulan | Efek per level (1–5) |
| --- | --- | --- |
| Manajer grup | 3–10 jt | Stres jadwal −5%, tawaran +5% |
| Trainer vocal/dance/rap | 3–12 jt | Latihan +10% |
| Produser in-house | 8–30 jt | demo_quality +4 |
| Koreografer | 5–20 jt | Biaya koreo −10%, perform +2 |
| Stylist | 3–12 jt | styling_score +4 |
| A&R | 5–15 jt | Info tren lebih akurat |
| PR | 5–15 jt | Dampak skandal −10% |
| Legal | 8–20 jt | Opsi tuntut hukum, kontrak lebih baik |
| Konselor | 4–10 jt | Stres −5/minggu untuk semua |
| Marketing global | 10–25 jt | Pasar asing +10% |

Staf bisa dibajak rival (peluang naik bila gaji < pasar).

### 14.2 Fasilitas (level 0–5)
Ruang dance, vokal, rap, studio rekaman (bisa disewakan), asrama (kamar menentukan relasi), gym, kantin, ruang konseling, studio konten, gedung agensi (kapasitas trainee 10/20/35/50/80, grup 1/2/4/6/10).

### 14.3 Keuangan
- Pemasukan: streaming (Rp/stream setara 0,0035 USD → konversi mata uang game), album fisik, konser & merch, endorsement, variety, fan platform, lisensi lagu, sewa studio.
- Pengeluaran: gaji staf, biaya trainee, produksi, MV, promosi, sewa venue, cicilan utang.
- Laporan laba-rugi bulanan + grafik arus kas. Pinjaman bank (bunga 1%/bulan). Investor (menukar saham dengan dana). IPO setelah reputasi ≥ 80 dan aset ≥ 50 M.
- Mata uang tunggal: **Won fiktif (₩)**. Tidak ada mata uang premium yang memengaruhi gameplay.

### 14.4 Kontrak
- Trainee: tanpa gaji, utang biaya trainee.
- Standar: 7 tahun (336 minggu), bagi hasil agensi 60–80%. Penghasilan idol baru mulai setelah utang lunas.
- Renegosiasi tahun ke-7: tiap anggota memutuskan perpanjang/pindah/solo dari `loyalty, kepuasan finansial, relasi grup, tawaran rival`. Hasil: perpanjang semua / sebagian / disband.
- Wajib militer (anggota pria, usia 28 sebelum akhir tahun): hiatus 18–21 bulan; bisa ditunda dengan prestasi tertentu (opsi realisme, bisa dimatikan).

### 14.5 Level agensi & unlock bertahap (solusi K1)
| Level | Membuka |
| --- | --- |
| 1 | Rekrut, latihan, evaluasi bulanan, keuangan dasar |
| 2 | Debut grup, digital single, 1 music show |
| 3 | Mini album, semua music show, SNS feed |
| 4 | Variety, fansign, staf A&R/PR |
| 5 | Konser domestik, merchandise, kolab dance challenge |
| 6 | Full album, aktivitas individu, survival show |
| 8 | Tur Asia, kolab lagu feat., pasar Jepang |
| 10 | Award besar, unit, akuisisi |
| 12 | Tur dunia, kolab luar negeri, investor |
| 15+ | IPO, label induk, mode sandbox setelah tahun ke-10 |

---

## 15. Layar & UX

### 15.1 Daftar halaman
Setiap halaman game punya adegan atau elemen pixel (VISUAL_SPEC §4), bukan sekadar tabel teks.

1. Landing + login/daftar (email).
2. Pembuatan agensi (nama, logo, kota).
3. **Dashboard** (minggu sekarang, uang, notifikasi, tombol "Minggu berikutnya", ringkasan grup).
4. Trainee & Idol (daftar, profil detail, stat, kondisi, relasi).
5. Latihan (jadwal latihan mingguan drag-and-drop).
6. Grup (pembentukan, posisi, identitas, fandom).
7. Produksi comeback (wizard 8 tahap).
8. Jadwal & promosi (kalender mingguan).
9. Chart (semua chart fiktif).
10. Music show & award.
11. Fandom & SNS feed.
12. Industri (agensi & grup NPC, kalender comeback).
13. Kolaborasi (proposal, negosiasi, riwayat).
14. Dressing room (outfit, rambut, makeup, preset).
15. Agensi (staf, fasilitas, keuangan, kontrak).
16. Kotak masuk berita & event/krisis.
17. Pencapaian & riwayat perusahaan.
18. Pengaturan (bahasa, ukuran teks, offline stamina, akun).

### 15.2 Prinsip UX
Mobile-first; target sentuh ≥ 44 px; teks minimal 14 px dan bisa diperbesar; setiap angka punya tooltip "kenapa"; tombol skip/percepat animasi; konfirmasi untuk aksi mahal; dark mode.

### 15.3 Onboarding
Tutorial 3 minggu pertama dengan tugas terarah (rekrut 3 trainee → latih → evaluasi bulanan). Fitur baru diperkenalkan tepat saat dibuka (14.5).

---

## 16. Kalender industri tahunan

| Minggu | Event |
| --- | --- |
| 1–4 | Tahun baru, Lunar New Year special (variety) |
| 13–16 | Pendaftaran survival show |
| 17–24 | Survival show tayang |
| 17–20 | Festival kampus musim semi |
| 25–32 | Musim panas: konsep summer populer, festival musik |
| 33–36 | Chuseok special, festival kampus musim gugur |
| 41–48 | Musim award, lagu Natal |
| Setiap bulan minggu 4 | Evaluasi trainee, laporan keuangan |

---

## 17. Arsitektur web

```
Browser (Next.js + React + PixiJS, PWA)
   │ aksi (HTTPS, sesi)
   ▼
Server game (Next.js route handlers / server actions)
   ├── Auth (Supabase Auth) ──► Layanan email (Resend/Brevo SMTP)
   ├── Database PostgreSQL (Supabase) — state save, katalog, log
   └── Cron mingguan (Vercel/Supabase Cron) — simulasi dunia online/musim
```

| Lapisan | Pilihan | Alternatif |
| --- | --- | --- |
| Frontend | Next.js 15+ (App Router), React, TypeScript, Tailwind CSS | SvelteKit, Nuxt |
| State UI | Zustand / React Query | Redux Toolkit |
| Backend | Route handlers + server actions | Laravel, NestJS |
| Database | PostgreSQL (Supabase) | MySQL, Firestore |
| Auth | Supabase Auth: email+password, magic link, verifikasi email, reset password | Auth.js, Firebase Auth |
| Email | Resend atau Brevo (SMTP transaksional) | — |
| Grafis/animasi | PixiJS v8 untuk SEMUA adegan pixel; sprite prosedural dari template + override PNG (VISUAL_SPEC §3) | Phaser |
| Hosting | Vercel + Supabase | VPS Docker |
| Test | Vitest (logika), Playwright (E2E) | Jest, Cypress |

**Prinsip:** logika simulasi ditulis sebagai paket TypeScript murni (`/packages/engine`) tanpa ketergantungan ke UI/DB, sehingga bisa diuji unit dan dijalankan di server.

---

## 18. Teknis: auth, database, API, keamanan

### 18.1 Alur login email
1. Daftar: email + password (≥ 8 karakter) atau magic link.
2. Kirim email verifikasi; akun aktif setelah link diklik.
3. Login → sesi (JWT, cookie httpOnly).
4. Lupa password → link reset ke email.
5. Login pertama → buat agensi; save otomatis tersimpan ke akun.
6. Opsional: maksimal 3 slot save per akun.

### 18.2 Skema database (ringkas)
```sql
create table profiles (id uuid primary key references auth.users, display_name text, locale text default 'id', text_scale int default 100, created_at timestamptz default now());
create table saves (id uuid primary key default gen_random_uuid(), user_id uuid references profiles(id) on delete cascade, slot int check (slot between 1 and 3), rng_seed bigint, current_week int default 1, game_version text, updated_at timestamptz default now(), unique(user_id, slot));
create table agencies (id uuid primary key default gen_random_uuid(), save_id uuid references saves(id) on delete cascade, is_player boolean, name text, tier text, personality text, money bigint, reputation int, level int, exp int, facilities jsonb, bankrupt boolean default false);
create table idols (id uuid primary key default gen_random_uuid(), save_id uuid references saves(id) on delete cascade, agency_id uuid references agencies(id), data jsonb, status text);
create table groups (id uuid primary key default gen_random_uuid(), save_id uuid references saves(id) on delete cascade, agency_id uuid references agencies(id), data jsonb, status text);
create table releases (id uuid primary key default gen_random_uuid(), save_id uuid references saves(id) on delete cascade, group_id uuid references groups(id), release_week int, data jsonb);
create table chart_entries (save_id uuid, chart text, week int, rank int, release_id uuid, value bigint, primary key(save_id, chart, week, rank));
create table collabs (id uuid primary key default gen_random_uuid(), save_id uuid references saves(id) on delete cascade, data jsonb, status text);
create table events_log (id bigserial primary key, save_id uuid references saves(id) on delete cascade, week int, type text, payload jsonb, created_at timestamptz default now());
create table owned_items (save_id uuid references saves(id) on delete cascade, item_id text, qty int default 1, primary key(save_id, item_id));
create table save_snapshots (id bigserial primary key, save_id uuid references saves(id) on delete cascade, week int, state jsonb, created_at timestamptz default now());
-- katalog statis (outfit, rambut, makeup, nama NPC) dimuat dari file JSON di repo, bukan tabel per save
alter table saves enable row level security;
create policy "own saves" on saves for all using (auth.uid() = user_id);
-- terapkan policy serupa (join ke saves.user_id) untuk semua tabel per save
```

### 18.3 Endpoint API (contoh)
| Metode | Path | Fungsi |
| --- | --- | --- |
| POST | /api/saves | Buat save + agensi + dunia NPC |
| GET | /api/saves/:id/state | Ambil state (+ ringkasan offline) |
| POST | /api/saves/:id/actions | Kirim aksi (latih, jadwal, beli, dll.), divalidasi server |
| POST | /api/saves/:id/advance-week | Proses 1 minggu (Bagian 4.2) |
| POST | /api/saves/:id/comebacks | Mulai/lanjutkan wizard produksi |
| POST | /api/saves/:id/collabs | Ajukan proposal kolab |
| POST | /api/saves/:id/crisis/:eventId | Pilih respons krisis |
| GET | /api/catalog/outfits | Katalog outfit (cache CDN) |
| POST | /api/saves/:id/rollback | Kembali ke snapshot (maks 7 hari) |

### 18.4 Keamanan & kualitas
- Row Level Security di semua tabel; server tidak pernah mempercayai angka dari browser.
- Rate limit `advance-week` (mis. 2/detik). Validasi input dengan Zod.
- i18n: semua string di `/locales/{id,en,ko}.json`.
- Unit test untuk setiap rumus (Bagian 6.2, 8.5, 9.1, 12). Snapshot test: seed tetap → hasil 52 minggu identik.
- Logging error (Sentry) + tombol "Laporkan bug" yang melampirkan id save dan minggu.

---

## 19. Ekonomi awal (balancing)

| Item | Nilai awal |
| --- | --- |
| Modal awal pemain | ₩ 300 jt |
| Biaya trainee/bulan | ₩ 0,8 jt |
| Mini album (produksi standar) | ₩ 60–150 jt |
| MV tier 3 | ₩ 50 jt |
| Pendapatan rookie rata-rata/comeback | ₩ 80–250 jt |
| Grup top/comeback | ₩ 2–10 M |
| Konser 1.000 kursi | Biaya ₩ 10 jt, tiket ₩ 99 rb |
| Konser stadion 50.000 | Biaya ₩ 1,5 M |
| Target pemain bangkrut | < 10% di tahun pertama bila bermain wajar |

Semua angka di `/config/balance.json`.

---

## 20. Roadmap pengembangan

Rencana operasional (urutan tugas yang dicentang) ada di `docs/PROGRESS.md`; ringkasannya:

1. **Prototipe spreadsheet (2–4 minggu):** uji rumus 6.2, 8.5, 9.1 dan ekonomi 19.
2. **MVP (2–3 bulan):** login email + cloud save, 1 agensi, 8–10 trainee, latihan, evaluasi bulanan, debut 1 grup, 1 comeback (wizard sederhana), 1 chart, keuangan dasar, 200 outfit pertama.
3. **Alpha (3–4 bulan):** music show + trofi, fandom berlapis, SNS feed, variety, konser, 5–8 agensi NPC dengan grupnya, kolab dasar (feat., dance challenge), kesehatan & stres, 600 outfit.
4. **Beta (3–4 bulan):** kontrak & renegosiasi, skandal, award, pasar global & tur, aktivitas individu, relasi anggota, survival show, semua jenis kolab, 15–25 agensi NPC, 1.000 outfit.
5. **Rilis:** PWA, lokalisasi 3 bahasa, update outfit bulanan.
6. **Pasca rilis:** multiplayer musiman, sandbox, editor karakter.

### Checklist MVP
- [ ] Repo monorepo: `/apps/web` (Next.js), `/packages/engine` (simulasi), `/data` (katalog JSON)
- [ ] Supabase project + Auth email + RLS
- [ ] Data model Bagian 5 + skema 18.2
- [ ] Engine: advanceWeek, training, evaluation, comeback score, chart
- [ ] Halaman 1–9 dan 14 (Bagian 15.1)
- [ ] Impor `data/*.json` + mesin sprite pixel
- [ ] Unit test rumus + snapshot 52 minggu

---

## 21. Sumber riset

- Deskripsi resmi Monthly Entertainment: [QooApp](https://m-apps.qoo-app.com/en-US/app/22755), [Google Play](https://play.google.com/store/apps/details?id=com.factory608.ME&hl=en), [App Store](https://apps.apple.com/us/app/monthly-entertainment/id1601164404)
- Wiki: [Manage](https://entertainment-monthly.fandom.com/wiki/Manage), [Artist Types](https://entertainment-monthly.fandom.com/wiki/Artist_Types), [Producing](https://entertainment-monthly.fandom.com/wiki/Producing_(Albums)), [Schedule](https://entertainment-monthly.fandom.com/wiki/Schedule), [Concert](https://entertainment-monthly.fandom.com/wiki/Concert), [Broadcasting Station](https://entertainment-monthly.fandom.com/wiki/Broadcasting_Station), [Epic Group](https://entertainment-monthly.fandom.com/wiki/Epic_Group), [Shop](https://entertainment-monthly.fandom.com/wiki/Shop), [Themes](https://entertainment-monthly.fandom.com/wiki/Themes), [Item](https://entertainment-monthly.fandom.com/wiki/Item), [NamuWiki](https://en.namu.wiki/w/%EC%9B%94%EA%B0%84%EC%97%94%ED%84%B0%ED%85%8C%EC%9D%B8%EB%A8%BC%ED%8A%B8)
- Ulasan: [Monthly Idol Google Play](https://play.google.com/store/apps/details?id=com.factory608.MI&gl=GB), [AppGrooves](https://appgrooves.com/app/monthly-idol-by-608factory/negative), [Monthly Entertainment Google Play](https://play.google.com/store/apps/details?id=com.factory608.ME&hl=en_AU), [AppBrain](https://www.appbrain.com/app/monthly-entertainment/com.factory608.ME)
- Patch notes outfit Monthly Idol: [App Store version history](https://apps.apple.com/bo/app/monthly-idol/id1407604160?l=en-GB)

Catatan: halaman wiki hanya terbaca lewat cuplikan pencarian; verifikasi angka MI2 di dalam game bila diperlukan.

