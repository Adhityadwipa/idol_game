# Menyambungkan Supabase (Fase 4)

Tanpa langkah ini game berjalan di **mode lokal** (save di browser). Setelah langkah ini, pemain wajib login email dan progres tersimpan di akun (cloud save, bisa dibuka di perangkat lain).

1. Buat project gratis di https://supabase.com.
2. Buka **SQL Editor** → tempel isi `supabase/migrations/0001_init.sql` → **Run**. Ini membuat tabel `profiles`, `saves`, `save_snapshots`, `events_log`, `bug_reports` beserta Row Level Security.
3. **Authentication → URL Configuration**: isi *Site URL* dengan alamat game (mis. `http://localhost:3000` saat pengembangan) dan tambahkan `http://localhost:3000/auth/callback` ke *Redirect URLs*.
4. **Project Settings → API**: salin *Project URL* dan *anon public key*.
5. Salin `.env.example` menjadi `.env.local`, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`. `SUPABASE_SERVICE_ROLE_KEY` tidak dipakai oleh game (jangan dibagikan).
6. Jalankan ulang `pnpm dev`. Banner "Mode lokal" hilang dan muncul tombol Masuk/Daftar.

## Yang terjadi di balik layar
- Browser hanya mengirim aksi (`POST /api/saves/:slot/actions`); server memvalidasi dengan Zod, menjalankan engine, lalu menyimpan state. Angka dari browser tidak dipercaya.
- Autosave tiap aksi; snapshot otomatis maksimal 1× sehari (7 terakhir disimpan) untuk rollback lewat `/api/saves/:slot/rollback`.
- Saat login pertama, save mode lokal bisa dipindah ke akun (hanya ke slot yang masih kosong).
- "Selama kamu pergi": stamina idol pulih +5 per 30 menit nyata (bisa dimatikan di Pengaturan).
- Rate limit `advance_week` 2×/detik per pengguna.
