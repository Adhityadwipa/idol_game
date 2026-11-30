# MULAI DI SINI — Panduan untuk Made

Folder ini adalah "paket proyek" game **K-Agency Story**. Kamu tidak perlu menulis kode: Claude (model Opus) yang membangun game-nya berdasarkan dokumen di folder ini. Tugasmu: memberi perintah, mereview hasil di browser, dan memberi masukan.

## Isi folder
| File | Untuk siapa | Isi |
| --- | --- | --- |
| `START_HERE.md` | Kamu | Panduan ini |
| `CLAUDE.md` | Claude | Aturan kerja; dibaca Claude Code otomatis di awal setiap sesi |
| `docs/SPEC.md` | Claude & kamu | Spesifikasi game lengkap |
| `docs/VISUAL_SPEC.md` | Claude & kamu | Spesifikasi pixel art: karakter, animasi, adegan, UI |
| `docs/PROGRESS.md` | Claude & kamu | Checklist 14 fase; Claude mencentang yang selesai |
| `data/*.json` | Game | 1.000 outfit, 150 rambut, 69 makeup, nama NPC, daftar template sprite |
| `.env.example` | Kamu | Contoh kunci Supabase (diisi di Fase 4) |

## Yang perlu disiapkan (sekali saja)
1. **Langganan Claude berbayar** (untuk memakai Claude Code dengan Opus).
2. **Claude Code.** Cara termudah: aplikasi **Claude Desktop** → tab **Code** (sudah termasuk Claude Code). Alternatif terminal (Windows PowerShell):
   ```
   irm https://claude.ai/install.ps1 | iex
   ```
   macOS/Linux:
   ```
   curl -fsSL https://claude.ai/install.sh | bash
   ```
   Panduan resmi: https://code.claude.com/docs/en/overview
3. **Node.js versi LTS** (https://nodejs.org) dan **Git** (https://git-scm.com). Di Windows, Git for Windows disarankan.
4. Nanti di Fase 4: akun gratis **Supabase** (https://supabase.com) untuk login email dan cloud save.

## Langkah mulai
1. Ekstrak ZIP ini ke folder, misalnya `Documents/k-agency-story`.
2. Buka folder itu di Claude Code (Desktop: pilih folder proyek; terminal: `cd` ke folder lalu ketik `claude`).
3. Pilih model **Opus**.
4. Kirim perintah pertama:

> Baca CLAUDE.md, docs/PROGRESS.md, dan docs/VISUAL_SPEC.md. Kerjakan Fase 0 dan Fase 1 sampai selesai. Setelah itu jelaskan dalam bahasa Indonesia cara aku melihat hasilnya di browser.

5. Setelah selesai, jalankan game (Claude akan memberi tahu, biasanya `pnpm dev` lalu buka http://localhost:3000). Lihat galeri sprite di `http://localhost:3000/dev/sprites` dan outfit di `/dev/outfits`.
6. Untuk melanjutkan, cukup kirim:

> Lanjutkan tugas berikutnya di docs/PROGRESS.md.

Ulangi sampai semua fase selesai. Kalau sesi terasa panjang, mulai sesi baru; Claude akan membaca PROGRESS.md dan tahu harus melanjutkan dari mana.

## Perintah yang berguna
| Situasi | Kirim ke Claude |
| --- | --- |
| Memberi masukan visual | "Di /dev/sprites, rambut 'wolf-cut' terlihat terlalu kotak. Perbaiki agar lebih natural, ini screenshot-nya." (lampirkan screenshot) |
| Mengganti sprite dengan buatanmu | "Aku menaruh sprite buatanku di public/sprites/overrides/top-crop-jacket.png, pastikan dipakai." |
| Ada error | Salin pesan error, kirim: "Ada error ini, perbaiki." |
| Ingin cek kemajuan | "Ringkas progres proyek dan apa yang tersisa." |
| Mengubah desain | "Ubah SPEC: konser maksimal 2 kali per bulan. Update dokumen dan kodenya." |
| Fase 4 (Supabase) | Buat project di Supabase, salin Project URL dan anon key ke file `.env.local` (contoh di `.env.example`), lalu: "Kunci Supabase sudah aku isi, lanjutkan Fase 4." |

## Ekspektasi yang realistis
- Game ini besar (14 fase). Perlu **banyak sesi**, bukan satu perintah. Sebelum login Supabase dipasang, game tetap bisa dicoba dalam "mode lokal".
- Sprite awal dibuat oleh kode (prosedural) agar game langsung punya visual. Kualitasnya bagus untuk mulai, tapi sebagai desainer kamu bisa meningkatkannya dengan menggambar sendiri di Aseprite lalu menaruh PNG di `public/sprites/overrides/`.
- Selalu review setiap tanda 👀 di PROGRESS.md. Masukanmu yang membuat game ini bagus.
- Angka balancing (uang, peluang skandal, dll.) ada di `config/balance.json` dan perlu disesuaikan dari hasil bermain.
