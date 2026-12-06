# K-AGENCY STORY --- VISUAL ASSET & CHARACTER IMPLEMENTATION SPEC

**Dokumen instruksi untuk Claude Code / Opus**\
**Tujuan:** menjaga konsistensi visual karakter dan mengintegrasikan
sprite buatan pengguna ke game tanpa menggambar ulang karakter secara
prosedural.

> **Prinsip utama:** Claude Code bukan pixel artist dan tidak boleh
> menafsirkan screenshot sebagai izin untuk membuat ulang karakter.
> Gambar referensi adalah sumber visual yang harus dipertahankan.
> Implementasi game harus menggunakan PNG asli yang disediakan pengguna.
> Jangan mengganti sprite dengan karakter baru yang "mirip".

------------------------------------------------------------------------

## 1. Prioritas instruksi

Jika ada konflik, ikuti urutan berikut:

1.  **PNG final yang disetujui pengguna** --- sumber kebenaran bentuk
    karakter, warna, pose, dan detail.
2.  Dokumen ini (`docs/VISUAL_ASSET_SPEC.md`).
3.  Data katalog aset dan metadata di proyek.
4.  Screenshot referensi --- hanya untuk memahami gaya, bukan untuk
    menyalin karakter atau menebak detail yang tidak terlihat.
5.  Sprite prosedural yang sudah ada --- hanya fallback sementara jika
    PNG belum tersedia.

Jangan mengubah desain karakter yang sudah disetujui tanpa instruksi
eksplisit.

## 2. Gaya visual global

Terapkan konsisten pada seluruh aset original K-Agency Story:

-   Gaya: cute chibi pixel art, tampilan era 16-bit.
-   Pixel harus tegas, berbentuk kotak, dan terbaca pada ukuran kecil.
-   Tidak boleh blur, anti-aliasing, painterly texture, atau gradient
    halus.
-   Palet terbatas, maksimal sekitar 24 warna per aset jika
    memungkinkan.
-   Outline utama dark plum/brown: `#2B1E2F`, bukan hitam murni.
-   Ketebalan outline karakter: sekitar 1 pixel pada ukuran final.
-   Shading cel sederhana: satu warna bayangan dan satu highlight untuk
    setiap warna utama.
-   Arah cahaya dari kiri atas.
-   Warna cerah, cheerful, sedikit pastel.
-   Semua desain harus orisinal. Jangan meniru karakter, logo, game,
    grup, atau orang nyata.

### Proporsi karakter

-   Proporsi chibi: kepala besar, sekitar 40% tinggi total.
-   Badan kecil, kaki pendek, berdiri tegak.
-   Mata besar dan gelap, highlight putih 1--2 pixel.
-   Mulut kecil berwarna pink; hidung berupa titik kecil atau tidak ada.
-   Rambut memiliki bentuk/helai chunky yang jelas dan 2--3 tingkat
    warna.
-   Pose default: tampak depan, tangan turun di sisi badan, kaki sedikit
    terbuka.

## 3. Ukuran dan format target

  Aset                     Ukuran akhir di game Catatan
  ---------------------- ---------------------- ---------------------------------
  Karakter, satu frame               32 × 48 px Ukuran target setelah dirapikan
  Potret kepala                      32 × 32 px Portrait / UI
  Ruangan                           128 × 64 px Satu panel ruangan
  Ikon UI                            16 × 16 px Pixel icon
  Panggung/background              480 × 270 px Background game

Gambar hasil generator boleh berukuran besar sebagai lembar kerja.
**Jangan menganggap ukuran gambar generator sebagai ukuran pixel
final.** Perkecil dengan Nearest Neighbor setelah kualitas pixel
diperiksa. Jangan memakai bilinear, bicubic, atau smoothing.

## 4. Karakter dasar: girl dan boy

Karakter dasar adalah fondasi semua pakaian, rambut, aksesori, dan
animasi. Jangan membuat outfit sebelum base character final dikonfirmasi
pengguna.

### 4.1 Base body

-   Buat dua gender: `girl` dan `boy`.
-   Satu sheet berisi 2 baris × 4 kolom.
-   Baris 1: GIRL.
-   Baris 2: BOY.
-   Urutan kolom:
    1.  Front view.
    2.  Side view menghadap kanan.
    3.  Back view.
    4.  Front view dengan tangan sedikit terangkat.
-   Outfit trainee polos:
    -   hoodie resleting abu-abu muda,
    -   kaus putih,
    -   celana pendek abu-abu gelap,
    -   sneakers putih.
-   Rambut placeholder pendek warna cokelat gelap, mudah diganti.
-   Girl: bahu sedikit lebih sempit.
-   Boy: bahu sedikit lebih lebar dan tubuh sedikit lebih tinggi.
-   Ukuran kepala, gaya mata, dan proporsi chibi harus sama.
-   Kaki berada pada baseline yang sama di semua sel.
-   Setiap karakter harus muat dalam sel 32 × 48 px setelah downscale.
-   Tidak ada teks.

### 4.2 Jangan lakukan

-   Jangan mengubah bentuk kepala, ukuran mata, bentuk rambut
    placeholder, panjang kaki, atau siluet tubuh saat membuat outfit.
-   Jangan membuat karakter baru untuk setiap pakaian.
-   Jangan mengubah pose, skala, atau baseline antar item.
-   Jangan menggabungkan pakaian, rambut, dan tubuh menjadi satu gambar
    jika tujuannya adalah sistem mix-and-match.
-   Jangan mengisi celah grid dengan detail buatan sendiri.

## 5. Variasi karakter

### 5.1 Warna kulit

Gunakan **base character yang sama**. Buat satu sheet:

-   8 warna kulit dari sangat terang sampai cokelat gelap.
-   Baris pertama girl, baris kedua boy.
-   Tampak depan, pose sama, skala sama.
-   Yang berubah hanya warna kulit. Jangan mengubah rambut, pakaian,
    wajah, atau proporsi.

### 5.2 Mata

Buat sheet terpisah berupa close-up kepala bergaya 64 × 64:

-   8 bentuk mata.
-   6 warna mata.
-   Proporsi wajah tetap sama.
-   Jangan mengubah bentuk kepala atau gaya rambut.

## 6. Outfit modular --- aturan paling penting

Outfit dipisahkan untuk girl dan boy. Setiap item harus cocok pada base
character gender yang sesuai.

### 6.1 Workflow wajib per kategori

Untuk setiap kategori dan konsep:

1.  Gunakan **PNG base character final yang sama** sebagai referensi.
2.  Buat satu sheet untuk satu gender, satu konsep, dan satu kategori
    saja.
3.  Buat maksimal 8 item per sheet, grid 4 × 2.
4.  Semua item tampak depan, pose sama, skala sama, dan kaki pada
    baseline sama.
5.  Pertahankan tubuh, kepala, rambut placeholder, dan pose base.
6.  Buat versi pertama dengan item **dipakai pada base character**,
    sementara bagian lain tetap outfit trainee abu-abu.
7.  Buat versi kedua berisi **8 item pakaian saja**, tanpa karakter,
    tetapi posisi dan skala harus sama dengan saat dikenakan agar bisa
    dipotong menjadi layer.
8.  Jangan mengarang item di luar daftar yang diminta.
9.  Periksa clipping: pakaian tidak boleh melayang, menembus badan, atau
    menutupi bagian yang seharusnya terlihat.
10. Minta persetujuan pengguna sebelum membuat kategori berikutnya.

### 6.2 Kategori girl

-   `tops`
-   `bottoms`
-   `dresses`
-   `outerwear_capes`
-   `shoes`
-   `accessories`

Contoh item girl dari panduan: - Tops: crop jacket, puff-sleeve blouse,
corset vest over shirt, off-shoulder top with sleeves, cropped cardigan,
sailor collar top, ruffle blouse, mini blazer, lace-up top, knit
sweater, varsity jacket, sequin top, tie-front shirt, hoodie crop,
bolero, tweed jacket. - Bottoms: pleated mini skirt, tennis skirt, tulle
skirt, mermaid skirt, A-line skirt, shorts with tights, skort, wide
jeans, cargo pants, flare pants, leather pants, biker shorts, midi slip
skirt, overall skirt, tiered ruffle skirt, split-hem pants. - Dresses:
babydoll dress, slip dress with cardigan, tweed dress, princess ball
gown, qipao-inspired dress, sequin mini dress, pinafore dress, modern
hanbok dress. - Outerwear: tulle cape, feather shoulder cape, hooded
velvet cloak, royal cape with gold trim, long trench coat, faux-fur
coat, cropped puffer, sheer organza robe, sparkle stage cape,
raincoat. - Shoes: platform boots, knee-high boots, Mary Janes, ballet
flats, chunky sneakers, ankle heels, cowboy boots, dance sneakers,
loafers with socks, glitter boots.

### 6.3 Kategori boy

-   `tops`
-   `bottoms`
-   `suits_sets`
-   `outerwear_capes`
-   `shoes`
-   `accessories`

Contoh item boy dari panduan: - Tops: oversized blazer, bomber jacket,
shirt with vest, harness over shirt, varsity jacket, turtleneck,
tailored suit jacket, utility jacket, hoodie, denim jacket, sleeveless
vest, knit cardigan, sequin jacket, military jacket, track jacket, open
shirt over tee. - Bottoms: wide slacks, cargo pants, leather pants,
straight jeans, ripped jeans, pleated trousers, jogger pants, bootcut
pants, parachute pants, suit trousers, track pants, bermuda shorts,
baggy trousers, overall pants, split-hem pants. - Suits & sets:
three-piece suit, double-breasted suit, tracksuit set,
school-uniform-inspired set, prince-style stage uniform, modern hanbok
durumagi set, tuxedo, denim-on-denim set. - Outerwear: long military
coat, hooded dark cloak, embroidered royal robe, knight-style half cape,
long trench coat, leather long coat, faux-fur coat, puffer jacket, sheer
layered robe, sparkle stage cape. - Shoes: combat boots, Chelsea boots,
chunky sneakers, high-top sneakers, loafers, derby shoes, cowboy boots,
dance sneakers, platform boots, running shoes.

### 6.4 Konsep dan palet

Gunakan palet konsep secara konsisten. Contoh:

  Konsep           Palet
  ---------------- ----------------------------------------------
  Girl/Boy Crush   black, cherry red, silver chrome
  Fresh            mint, lemon yellow, sky blue, white
  Pure             pearl white, baby pink, lilac, light blue
  Cute             baby pink, hot pink, lemon, pastel rainbow
  Elegant          ivory, gold, burgundy, royal purple
  Dark             black, wine red, charcoal, deep purple
  Retro            camel, chocolate brown, olive, orange
  Y2K              holographic, hot pink, silver, neon green
  Hip-hop          neon green, denim blue, gold, black
  Fantasy          holographic, lavender, emerald, pearl white
  Sporty           cobalt blue, red, white, neon green
  Classic          navy, white, camel, grey
  Trot             gold, red, purple, sparkling sequins
  Rock/Band        black, silver studs, red, denim
  Hanbok Modern    soft pastel silk colors with gold embroidery

Outfit harus stylish dan sesuai usia, tidak vulgar atau terlalu terbuka.

## 7. Rambut, aksesori, makeup, ekspresi

-   Rambut, hiasan kepala, dan makeup dipisah untuk girl dan boy.
-   Rambut harus mengikuti siluet kepala base yang disetujui.
-   Jangan mengubah ukuran kepala ketika mengganti rambut.
-   Aksesori harus punya anchor/posisi pemasangan yang konsisten.
-   Ekspresi dibuat terpisah dari sprite tubuh jika digunakan sebagai
    portrait/UI.
-   Portrait ekspresi: sheet 4 × 3, 12 ekspresi: neutral, happy, very
    happy, shy blush, surprised, sad, crying, angry, tired, confident
    wink, nervous sweat, sleepy.
-   Buat sheet ekspresi terpisah untuk girl dan boy dengan proporsi
    wajah sama.
-   Emote bubble: sheet 5 × 2, ukuran gaya 8 × 8, berisi heart, sweat
    drop, anger mark, zzz, music note, star, exclamation mark, question
    mark, lightning bolt, rain cloud.

## 8. Pose dan animasi

Buat satu sheet per gender. Pertahankan base character dan outfit
trainee abu-abu.

Urutan animasi: 1. Idle --- 2 frame. 2. Walk side view --- 4 frame. 3.
Sing dengan mikrofon --- 2 frame. 4. Dance move A --- 8 frame. 5. Dance
move B --- 8 frame. 6. Rap dengan gestur tangan --- 4 frame. 7. Wave to
fans --- 3 frame. 8. Celebrate dengan lompatan --- 4 frame. 9. Tired/sad
--- 2 frame. 10. Sitting dan sleeping --- masing-masing 2 frame.

Setiap frame harus berada dalam sel sama besar dan baseline konsisten.
Jangan mencampur frame animasi dengan outfit sheet.

## 9. Background keying dan file PNG

-   Latar default untuk lembar aset: solid `#00FF00`.
-   Jika aset memiliki warna hijau yang harus dipertahankan, gunakan
    latar `#FF00FF`.
-   Jangan gunakan gradient, tekstur, bayangan lantai, atau objek
    dekoratif pada background.
-   Hasil akhir harus PNG transparan setelah proses keying.
-   Hati-hati agar warna hijau/magenta yang merupakan bagian objek tidak
    ikut terhapus.
-   Jangan melakukan chroma key otomatis tanpa preview dan validasi tepi
    sprite.
-   Simpan file sumber asli sebelum crop/keying.

## 10. Penamaan file dan struktur folder

Gunakan nama file lowercase, hyphen-separated, tanpa spasi.

``` text
art/
  incoming/                 # file sumber mentah dari pengguna
  processed/                # hasil crop/keying yang belum disetujui
public/
  sprites/
    overrides/
      girl/
        base/
        skin/
        eyes/
        hair/
        tops/
        bottoms/
        dresses/
        outerwear-capes/
        shoes/
        accessories/
        expressions/
        animations/
      boy/
        base/
        skin/
        eyes/
        hair/
        tops/
        bottoms/
        suits-sets/
        outerwear-capes/
        shoes/
        accessories/
        expressions/
        animations/
data/
  outfits_girl.json
  outfits_boy.json
docs/
  VISUAL_ASSET_SPEC.md
  ASSET_MANIFEST.md
  references/
```

Pola nama file:

`{gender}-{category}-{item-id}.png`

Contoh: - `girl-base-front.png` - `boy-base-side-right.png` -
`girl-top-crop-jacket.png` - `boy-outerwear-royal-robe.png` -
`girl-expression-happy.png`

Jangan mengubah nama file yang sudah dipakai di katalog tanpa
memperbarui semua referensi.

## 11. Katalog outfit

Buat atau perbarui:

-   `data/outfits_girl.json`
-   `data/outfits_boy.json`

Setiap entri minimal memiliki: - `id` unik dan stabil, - `name`, -
`gender`, - `category`, - `concept`, - `image`, - `layer`, -
`unlockCondition` jika game memerlukannya.

Jangan membuat 500 item dummy atau mengarang aset yang belum ada. Jumlah
katalog harus sesuai file PNG nyata yang sudah tersedia. Jangan menandai
item sebagai selesai jika file-nya belum ada.

Contoh struktur:

``` json
{
  "id": "girl-top-crop-jacket",
  "name": "Crop Jacket",
  "gender": "girl",
  "category": "tops",
  "concept": "y2k",
  "image": "/sprites/overrides/girl/tops/girl-top-crop-jacket.png",
  "layer": "top"
}
```

## 12. Aturan kerja Claude Code

Sebelum mengubah kode:

1.  Periksa struktur proyek, framework, sistem rendering, dan sistem
    sprite yang sudah ada.
2.  Baca `docs/VISUAL_SPEC.md`, `docs/SPEC.md`, serta katalog aset yang
    tersedia jika ada.
3.  Cari tahu apakah game menggunakan canvas, DOM, sprite atlas, atau
    renderer lain. Jangan mengasumsikan teknologi.
4.  Laporkan file dan komponen yang akan disentuh.
5.  Jangan menghapus atau mengganti sistem lama tanpa persetujuan.
6.  Buat perubahan kecil dan dapat diuji.

### Larangan mutlak

-   DILARANG menggambar ulang karakter menggunakan CSS, SVG, emoji, atau
    procedural pixel art jika PNG final tersedia.
-   DILARANG mengganti karakter asli dengan karakter generik yang hanya
    "mirip".
-   DILARANG mengubah proporsi, warna, outline, atau detail sprite
    final.
-   DILARANG melakukan smoothing atau anti-aliasing saat resize.
-   DILARANG membuat item katalog palsu tanpa PNG.
-   DILARANG menimpa file sumber.
-   DILARANG menyimpulkan ukuran grid dari perkiraan jika belum
    diverifikasi.

### Implementasi yang diharapkan

-   Render PNG final secara langsung pada game.
-   Gunakan `image-rendering: pixelated` untuk elemen HTML/CSS bila
    relevan.
-   Untuk canvas, gunakan scaling nearest-neighbor / smoothing disabled.
-   Gunakan layer terpisah untuk body, bottom, shoes, top, outerwear,
    hair, accessories sesuai urutan render.
-   Sediakan fallback hanya jika file override tidak ditemukan.
-   Pastikan fallback tidak menggantikan PNG ketika PNG tersedia.

## 13. Tool import dan preview

Buat tool import yang:

1.  Membaca file dari `art/incoming/`.
2.  Meminta konfigurasi eksplisit: jumlah kolom, baris, margin, padding,
    dan urutan frame.
3.  Menampilkan preview grid sebelum crop.
4.  Memungkinkan koreksi konfigurasi grid.
5.  Memotong tiap sel tanpa mengubah rasio.
6.  Menghapus chroma background hanya setelah pengguna menyetujui
    preview.
7.  Menyimpan PNG individual ke folder yang sesuai.
8.  Memperbarui manifest dan katalog hanya untuk file yang benar-benar
    berhasil dibuat.
9.  Tidak pernah menimpa file tanpa konfirmasi.

Buat halaman preview: - `/dev/sprites` - `/dev/outfits`

Preview harus menampilkan aset aktual dari folder proyek, bukan
ilustrasi placeholder.

## 14. Validasi kualitas sebelum dianggap selesai

Untuk setiap aset periksa:

-   [ ] File PNG benar-benar ada.
-   [ ] Background transparan dan tepi tidak rusak.
-   [ ] Ukuran sesuai spesifikasi.
-   [ ] Pixel tidak blur.
-   [ ] Outline dark plum konsisten.
-   [ ] Skala dan baseline cocok dengan base character.
-   [ ] Girl dan boy tidak tertukar.
-   [ ] Outfit berada pada posisi tubuh yang benar.
-   [ ] Tidak ada clipping atau bagian melayang.
-   [ ] Katalog menunjuk ke path yang benar.
-   [ ] Aset terlihat benar pada ukuran tampilan game.
-   [ ] Fallback tidak menimpa aset PNG.

Jika salah satu pemeriksaan gagal, tandai sebagai `needs_review`, bukan
`complete`.

## 15. Tahapan pengerjaan

Kerjakan bertahap dan tunggu persetujuan pengguna pada setiap milestone.

**Milestone 1 --- Audit proyek** - Identifikasi framework, renderer,
struktur asset, dan sistem karakter yang ada. - Jangan mengubah kode
dahulu. - Laporkan temuan dan rencana integrasi.

**Milestone 2 --- Base character** - Siapkan pipeline untuk base girl
dan boy. - Validasi front, side-right, back, arms-raised. - Kunci
ukuran, baseline, dan proporsi.

**Milestone 3 --- Skin dan eyes** - Import 8 skin tones. - Import 8 eye
shapes dan 6 eye colors. - Uji kombinasi tanpa mengubah identitas
karakter.

**Milestone 4 --- Outfit modular** - Import satu kategori, satu gender,
satu konsep setiap batch. - Uji fitting pada base character. - Update
katalog berdasarkan file nyata.

**Milestone 5 --- Hair, accessories, expressions** - Import layer
terpisah. - Uji anchor dan kombinasi.

**Milestone 6 --- Animation** - Import frame animasi per gender. - Uji
timing dan baseline.

**Milestone 7 --- Review** - Uji tampilan pada game dan halaman
preview. - Perbaiki hanya masalah teknis; jangan mengubah desain tanpa
izin.

------------------------------------------------------------------------

# PROMPT PERTAMA UNTUK CLAUDE CODE

Baca seluruh `docs/VISUAL_ASSET_SPEC.md` terlebih dahulu. Setelah itu,
lakukan **Milestone 1 --- Audit proyek saja**.

Periksa struktur proyek dan jelaskan: 1. Framework dan teknologi
rendering yang digunakan. 2. Bagaimana karakter saat ini dibuat dan
ditampilkan. 3. Di mana aset karakter dan outfit saat ini disimpan. 4.
Apakah sudah ada sistem layer atau character customization. 5. File apa
saja yang perlu diubah untuk menggunakan PNG override. 6. Risiko
integrasi yang dapat membuat karakter berubah bentuk atau terlihat
berbeda.

**Jangan mengedit file, jangan membuat karakter baru, jangan menggambar
ulang sprite, dan jangan membuat katalog dummy pada tahap ini.** Tunggu
persetujuan saya setelah laporan audit.
