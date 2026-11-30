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

