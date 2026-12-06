# Template gambar karakter berlapis (chibi 48×64)

Karakter di game dibangun dari lapisan terpisah yang ditumpuk dengan urutan ini:

1. `hair-back`: rambut belakang (di belakang badan: rambut panjang, ekor kuda, cepol)
2. `body`: badan dan kulit (kepala, telinga, leher, lengan, kaki)
3. `bottom`: celana/rok
4. `shoes`: sepatu
5. `top`: atasan
6. `face`: mata, mulut, pipi
7. `hair-front`: rambut depan (poni, jambang, kilau)

Setiap lapisan sudah dibuat lewat kode, jadi game langsung jalan. Bila Anda menggambar PNG untuk suatu
bagian, PNG itu **otomatis menggantikan** versi kode, tanpa perlu mengubah kode.

## Aturan file

- Ukuran **48×64 px**, latar transparan, posisi sama persis dengan panduan
  (`guide-girl-48x64.png`, `guide-boy-48x64.png`; versi 8× berkisi: `guide-*-8x.png`, garis pink tiap 8 px).
- Simpan di `public/sprites/overrides/chibi/<lapisan>/<id>.png`, contoh:
  - `chibi/hair-front/twin-tails.png` + `chibi/hair-back/twin-tails.png`
  - `chibi/top/hoodie.png`, `chibi/bottom/pleated-mini-skirt.png`, `chibi/shoes/dance-sneakers.png`
  - `chibi/body/girl.png`, `chibi/body/boy.png`, `chibi/face/round.png`
- Daftar id: gaya rambut di `data/hair.json` (`sprite.style`), pakaian di `src/sprites/clothing/{tops,bottoms,shoes}.ts`,
  bentuk mata: round, big, almond, upturned, droopy, monolid, dot, sparkle.
- Outline `#2B1E2F`, nearest-neighbor, tanpa anti-aliasing (VISUAL_ASSET_SPEC §2).

## Pewarnaan otomatis

- Gambar bagian yang warnanya bisa diganti pemain dengan **abu-abu netral** (terang–gelap bebas):
  rambut → warna rambut idol, `body` → warna kulit, `top` → warna utama outfit, `bottom` → warna kedua,
  `shoes` → warna sepatu. Gelap-terang abu-abu Anda dipertahankan sebagai bayangan/highlight.
- Piksel **berwarna** (pita, motif, kancing emas) dan outline `#2B1E2F` dipakai apa adanya.
- `face` tidak diwarnai ulang.

Catatan: versi PNG saat ini satu gambar untuk semua animasi (gerak = geser/lompat/balik sprite). Lengan terangkat
(lambai/selebrasi) hanya ada di versi kode.

## Lapisan dari gaya sheet pemilik (sheet-20)

Panduan ukuran/posisi: `ref-sheet20-48x64-8x.png` (karakter pemilik di bingkai 48×64, kisi 8 px).
Kirim satu sheet per bagian, semua menghadap depan, ukuran & posisi kepala sama dengan panduan, latar hijau polos:
1. **Badan dasar** girl & boy: kulit + wajah (mata, mulut), tanpa rambut, hanya pakaian dalam polos.
2. **Rambut saja** (tanpa wajah/badan), satu gaya per kotak, diletakkan di posisi kepala panduan.
3. **Atasan saja**, 4. **bawahan saja**, 5. **sepatu saja**, masing-masing di posisi tubuh panduan.
Karena tiap bagian digambar utuh, tidak ada area yang tertutup/bolong saat digabung, jadi tidak ada bercak.
