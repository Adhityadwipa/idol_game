# Deploy (Vercel + Supabase)

1. Siapkan Supabase produksi sesuai `docs/SUPABASE.md` (jalankan migrasi, atur Site URL ke domain produksi, tambah `https://DOMAIN/auth/callback` ke Redirect URLs).
2. Push repo ke GitHub, lalu di https://vercel.com → **Add New Project** → pilih repo.
3. Framework: Next.js (otomatis). Install command: `pnpm install`. Build: `pnpm build`.
4. **Environment Variables**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Opsional `NEXT_PUBLIC_ENABLE_DEV_PAGES=1` bila ingin galeri `/dev/*` aktif untuk review.
5. Deploy. Setelah online, game bisa dipasang sebagai aplikasi (PWA) dari menu browser "Tambahkan ke layar utama".

Catatan:
- Tanpa variabel Supabase, build produksi tetap jalan dalam mode lokal (save di browser).
- Ikon PWA dibuat dari sprite: `npx tsx scripts/make-icons.ts`.
- BGM: taruh file `.mp3` bebas royalti di `public/audio/bgm/`; daftar dibuat otomatis saat `pnpm dev`/`pnpm build`.

## GitHub Pages (akses langsung, tanpa server)
Workflow `.github/workflows/pages.yml` membangun situs statis (`scripts/build-pages.sh`) setiap push ke branch utama dan men-deploy ke
`https://adhityadwipa.github.io/idol_game/`.
- Sekali saja: buka repo di GitHub → **Settings → Pages → Build and deployment → Source: GitHub Actions**, lalu jalankan ulang workflow (tab Actions → "Deploy ke GitHub Pages" → Run workflow).
- Versi Pages berjalan di **mode lokal**: save tersimpan di browser (IndexedDB) perangkat itu. Pakai Pengaturan → Ekspor/Impor save untuk memindahkan progres antar perangkat.
- Cloud save lewat akun (Supabase) butuh server Next.js (mis. Vercel) — lihat bagian di atas.
