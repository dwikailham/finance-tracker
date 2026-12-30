# Finance Tracker

Aplikasi PWA mobile-first untuk mencatat pengeluaran, mengatur budget per
kategori, dan menemukan kategori yang bisa di-cutback. Bahasa UI: Indonesia,
mata uang: Rupiah (IDR).

**Stack:** Next.js (App Router) + TypeScript · Supabase (PostgreSQL + Auth,
plan Free cukup) · deploy di Vercel · PWA (manifest + service worker,
installable, app shell offline).

## Fitur

- Login/daftar email + password (Supabase Auth)
- Dashboard: total pengeluaran bulan terpilih, kategori terbesar, sisa budget
- Tambah/edit/hapus pengeluaran (tanggal, kategori, deskripsi, metode bayar,
  jumlah, catatan)
- Riwayat dengan pencarian dan filter bulan/kategori
- Budget bulanan per kategori dengan progress bar, patokan rata-rata
  3 bulan sebelumnya, dan target potong (%)
- Analisis: grafik total per bulan, ranking kategori, kandidat cutback
  dengan potensi hemat per bulan/tahun
- Impor CSV (kompatibel kolom spreadsheet:
  `Tanggal,Kategori,Deskripsi,Metode Bayar,Jumlah,Catatan,Bulan`) dengan
  pencegahan duplikat, dan export CSV untuk backup
- Kategori bawaan generik dibuat otomatis untuk pengguna baru
- Setiap pengguna hanya bisa mengakses datanya sendiri (Row Level Security)

## Setup Supabase (sekali saja)

1. Buat akun/project di [supabase.com](https://supabase.com) — plan **Free**
   cukup untuk pemakaian pribadi.
2. Buka **SQL Editor** di dashboard Supabase, tempel isi
   [`supabase/migrations/20261230000000_init.sql`](supabase/migrations/20261230000000_init.sql),
   lalu **Run**. Ini membuat tabel `categories`, `expenses`, `budgets`,
   mengaktifkan Row Level Security, dan trigger seed kategori default.
   (Alternatif: `supabase db push` dengan Supabase CLI.)
3. Di **Authentication → Providers**, pastikan **Email** aktif.
   Opsional: matikan "Confirm email" di Authentication → Settings bila
   ingin daftar langsung bisa masuk tanpa verifikasi email.
4. Ambil kredensial di **Settings → API**:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

> ⚠️ Hanya gunakan **anon public key** di frontend. Key ini aman diekspos
> karena semua tabel dilindungi RLS. **Jangan pernah** memakai
> `service_role key` di frontend atau commit ke repo.

## Deploy ke Vercel

1. Push repo ini ke GitHub.
2. Di [vercel.com](https://vercel.com) → **Add New → Project** → import repo
   ini. Framework preset **Next.js** terdeteksi otomatis; tidak perlu ubah
   build command.
3. Di **Environment Variables**, tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. **Deploy**. Aplikasi langsung punya URL sendiri
   (`https://<nama-project>.vercel.app`) yang bisa dibuka 24/7.
5. Buka URL-nya di handphone → menu browser → **Add to Home Screen /
   Install app** untuk memasangnya sebagai PWA.
6. (Opsional) Tambahkan domain sendiri di Vercel → Settings → Domains.

Bila environment variable belum diisi, aplikasi menampilkan layar setup
alih-alih error, jadi aman di-deploy duluan baru diisi kemudian
(setelah mengisi env var, lakukan redeploy).

## Pengembangan lokal

```bash
npm install
cp .env.example .env.local   # lalu isi URL + anon key Supabase kamu
npm run dev                  # http://localhost:3000
npm run build                # build produksi
npm run typecheck            # cek TypeScript
```

Ikon PWA di `public/icons/` tidak disimpan di repo — ikon dibuat otomatis
saat `npm run dev` / `npm run build` oleh `scripts/generate-icons.mjs`
(tanpa dependency tambahan), dan file PNG hasil generate di-gitignore.

## Format CSV impor/export

```csv
Tanggal,Kategori,Deskripsi,Metode Bayar,Jumlah,Catatan,Bulan
01/09/2025,Tagihan,wifi,Transfer Bank,Rp200.000,,2025-09
05/09/2025,Jajan,kopi susu,Cash,25000,,2025-09
```

- Tanggal: `DD/MM/YYYY` atau `YYYY-MM-DD`
- Jumlah: `200000`, `200.000`, atau `Rp200.000` semua diterima
- Kolom `Bulan` diabaikan saat impor (diturunkan dari Tanggal)
- Kategori yang belum ada dibuat otomatis
- Baris yang persis sama dengan data yang sudah ada dilewati, jadi impor
  ulang file yang sama tidak menggandakan data

## Keamanan & privasi

- Repo ini boleh publik: isinya hanya kode. **Jangan** commit data
  keuangan, file `.env.local`, token, atau secret apa pun.
- Data tersimpan di Supabase milikmu; RLS memastikan tiap akun hanya bisa
  membaca/menulis barisnya sendiri.
- Supabase plan Free: project bisa di-pause setelah ±1 minggu tidak aktif
  (bisa di-restore dari dashboard) dan tidak ada backup otomatis — gunakan
  fitur **Export / backup CSV** secara berkala.

## Struktur proyek

```
app/                  Halaman utama (App Router) + styling global
components/           Form auth, modal pengeluaran, view Beranda/Riwayat/Budget/Analisis
lib/                  Client Supabase, tipe data, utilitas, parser CSV
public/               Manifest PWA, service worker, ikon
supabase/migrations/  Skema database + RLS (jalankan di Supabase)
```
