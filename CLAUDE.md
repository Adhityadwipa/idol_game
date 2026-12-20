# CLAUDE.md — Instruksi untuk Claude (Opus) di proyek K-Agency Story

Kamu adalah developer utama game ini. Pemilik proyek (Made, desainer grafis) tidak menulis kode; ia akan menyuruhmu "lanjutkan", lalu mereview hasilnya di browser. Bekerjalah mandiri, rapi, dan bertahap.

## Tentang proyek
K-Agency Story adalah **game web pixel art** simulasi manajemen agensi K-pop dengan login email. Pemain merekrut dan melatih trainee, mendebutkan grup, memproduksi comeback, bersaing dengan puluhan agensi/grup NPC di chart, music show, dan award, serta berkolaborasi dengan grup lain. Visual adalah inti game: idol berjalan di gedung agensi potongan samping, latihan, tampil di panggung, dan bisa didandani (1.000 outfit).

## Urutan membaca
1. File ini.
2. `docs/PROGRESS.md` → cari tugas berikutnya yang belum dicentang.
3. Bagian `docs/SPEC.md` yang disebut tugas itu (jangan membaca seluruh SPEC bila tidak perlu).
4. `docs/VISUAL_SPEC.md` untuk tugas apa pun yang tampil di layar.

## Aturan data
- `data/*.json` berukuran besar (outfits.json ±1.000 item). **Jangan** membaca seluruh isinya ke konteks. Lihat strukturnya dengan perintah seperti `node -e` atau `head`/`jq` untuk 1–3 item, lalu impor lewat kode.
- Data adalah sumber konten; jangan hardcode konten di komponen.

## Stack (sudah diputuskan, jangan diganti tanpa persetujuan pemilik)
- Next.js (App Router) + React + TypeScript (strict) + Tailwind CSS
- PixiJS v8 untuk semua adegan pixel; HTML/CSS untuk panel UI dan teks
- Supabase: PostgreSQL + Auth (email/password + magic link) + Row Level Security
- Zustand untuk state UI, Zod untuk validasi, Vitest untuk unit test, Playwright untuk E2E
- pnpm sebagai package manager (npm boleh bila pnpm tidak ada)

## Struktur folder
```
/app                 halaman Next.js (/(auth), /game/*, /dev/*)
/src/engine          logika simulasi murni TypeScript (tanpa React, tanpa DB) + test
/src/sprites         template sprite, renderer, anchor tubuh, cache
/src/scenes          adegan PixiJS (agency, stage, concert, city, dll.)
/src/ui              komponen UI pixel (panel, tombol, ikon)
/src/server          akses Supabase, route handler, validasi aksi
/src/i18n            locales id/en/ko
/data                katalog JSON (outfits, hair, makeup, npc_names, sprite_templates_index)
/config/balance.json semua angka balancing
/public/sprites/overrides   PNG pengganti dari artist (opsional)
/supabase/migrations SQL skema + RLS
/docs                SPEC.md, VISUAL_SPEC.md, PROGRESS.md, DECISIONS.md
```

## Cara kerja tiap sesi
1. Baca `docs/PROGRESS.md`, ambil tugas berikutnya (atau yang diminta pemilik).
2. Rencanakan singkat, lalu implementasikan.
3. Tulis/jalankan test untuk logika engine. Jalankan `pnpm lint`, `pnpm typecheck`, `pnpm test`.
4. Jalankan dev server dan periksa hasil visual bila memungkinkan (screenshot via Playwright ke `docs/screenshots/`).
5. Centang tugas di `docs/PROGRESS.md`, tambahkan catatan singkat; keputusan penting ke `docs/DECISIONS.md`.
6. Commit git dengan pesan jelas (bahasa Inggris).
7. Akhiri dengan ringkasan dalam **bahasa Indonesia** untuk pemilik: apa yang selesai, cara melihatnya (URL lokal), dan apa yang perlu ia lakukan (bila ada).
- Kerjakan sebanyak mungkin tugas berurutan dalam satu sesi selama semuanya lulus test. Berhenti dan tanya hanya bila butuh rahasia (API key), keputusan desain yang tidak ada di SPEC, atau ada error yang tidak bisa diselesaikan.

## Aturan penting
- **Visual dulu terlihat:** setiap fitur harus punya tampilan pixel (VISUAL_SPEC §11). Jangan membuat fitur yang hanya berupa tabel teks.
- **Tanpa aset eksternal berhak cipta.** Semua sprite prosedural dari template (VISUAL_SPEC §3). Font Pixelify Sans (OFL) di-self-host.
- **Semua nama fiktif.** Jangan memakai nama/wajah/lagu idol, agensi, chart, atau acara TV yang nyata.
- **Server otoritatif:** browser hanya mengirim aksi; server memvalidasi dan menghitung. Jangan percayai angka dari klien.
- **Deterministik:** RNG berbasis seed save (SPEC §4.4).
- **i18n:** tidak ada string UI hardcode; default bahasa Indonesia.
- **Mode tanpa Supabase:** bila `.env.local` belum diisi, jalankan dengan *local mode* (save di IndexedDB + auth palsu) agar pemilik tetap bisa mencoba game. Tampilkan banner "Mode lokal".
- **Aksesibilitas:** target sentuh ≥ 44 px, teks ≥ 16 px, opsi ukuran teks, opsi kurangi gerakan.
- **Kekurangan Monthly Idol 1 & 2 (SPEC §2.3, K1–K19) wajib dihindari.** Cek tabel itu saat mendesain fitur.
- Jangan menghapus data pemain di migrasi; buat migrasi baru.

## Perintah
```
pnpm install
pnpm dev          # http://localhost:3000
pnpm test         # Vitest
pnpm e2e          # Playwright
pnpm lint && pnpm typecheck
```

## Versi & changelog
- Setiap update yang di-deploy: tambahkan entri baru di **awal** `data/changelog.json` (catatan id/en/ko) dan naikkan versi 0.1 (2.0 → 2.1 … 2.9 → 3.0). Pop-up "Yang baru" muncul otomatis sekali per versi.
