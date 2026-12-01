# Pasang di Vercel + Supabase

Urutannya: **cadangan → Supabase → Vercel → sambungkan perangkat → cek**. Tidak perlu mengedit file.

## Yang tersimpan di mana

| Data | Tanpa `SUPABASE_SYNC` | Dengan `SUPABASE_SYNC=1` |
|---|---|---|
| Master item (daftar "Barang lain") | Supabase | Supabase |
| Hasil SO, data rak, pengaturan | Masing-masing HP/browser | Dibagikan lewat Supabase ke semua perangkat |

Perubahan dari perangkat lain diambil berkala (tiap ±4 detik selama halaman terbuka). PIC tetap bisa bekerja tanpa internet; hasilnya terkirim saat tersambung.

## Sebelum mulai

- **Branch yang di-deploy** harus berisi `supabase/sync.sql`. Vercel men-deploy branch default sebagai produksi; gabungkan dulu perubahan ke `main`, atau ganti **Production Branch** di pengaturan proyek Vercel.
- **Paket dan biaya** (diperiksa 1 Des 2026, cek lagi karena bisa berubah):
  - Paket Hobby Vercel hanya untuk pemakaian pribadi atau non-komersial (<https://vercel.com/legal/terms>). Pemakaian operasional perusahaan kemungkinan perlu paket Pro.
  - Paket gratis Supabase: 500 MB database, egress 5 GB, proyek dijeda setelah 1 minggu tidak aktif, tanpa backup otomatis (<https://supabase.com/pricing>).
- **Unduh cadangan** dari setiap perangkat lama yang masih menyimpan data: tab **Data** → **Unduh cadangan** (PIC dan Admin). Data di HP terikat ke alamat situs, jadi tidak ikut pindah ke alamat Vercel yang baru.

## 1. Supabase

1. <https://supabase.com> → **New project** → pilih region terdekat (mis. Singapore).
2. **SQL Editor** → New query → tempel seluruh isi `supabase/schema.sql` → **Run** (tabel master item, hanya bisa dibaca).
3. **Table Editor** → `items_master` → **Insert → Import data from CSV** (kolom `code`, `name`; contoh `supabase/items_master_template.csv`).
4. Untuk data bersama:
   1. **SQL Editor** → New query → tempel isi `supabase/sync.sql` → **ganti email di baris paling bawah** → **Run**.
   2. **Authentication → Users → Add user**: email yang sama, kata sandi kuat, centang **Auto Confirm User**. Ini "akun tim".
   3. **Authentication → Sign In / Providers** → matikan **Allow new users to sign up**.
5. **Project Settings → API**: catat **Project URL** dan kunci **anon** (atau *publishable*).

⚠️ Jangan pakai kunci **service_role** / **secret**. Build sengaja **gagal** bila kunci itu terdeteksi.

## 2. Vercel

1. <https://vercel.com> → **Add New… → Project** → impor repo `WMS-task`.
2. Biarkan pengaturan build: sudah diatur `vercel.json` di root repo.
3. **Environment Variables**:

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | Project URL |
   | `SUPABASE_ANON_KEY` | kunci anon / publishable |
   | `SUPABASE_SYNC` | `1` (hanya bila ingin data bersama) |

4. **Deploy**. Setelah mengubah variabel, lakukan **Redeploy**.

Integrasi **Vercel × Supabase** mengisi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` otomatis (dikenali build ini), tetapi `SUPABASE_SYNC` tetap harus ditambahkan sendiri.

## 3. Sambungkan perangkat (data bersama)

**Perangkat Admin lebih dulu.** Pengaturan pertama yang dibagikan akan menggantikan pengaturan di semua perangkat lain, karena itu aplikasi bertanya dulu ("Data bersama masih kosong").

1. Buka alamat Vercel di perangkat Admin → isi email dan kata sandi tim → masuk sebagai Admin.
2. Pada pertanyaan "Data bersama masih kosong":
   - Pengaturan di perangkat itu sudah benar → **Bagikan**.
   - Perangkat baru dan data lama ada di file cadangan → **Batal**, lalu tab **Data** → **Pulihkan dari file cadangan** → **Ya** → **Ya** (pulihkan pengaturan) → periksa daftar pengguna yang ditampilkan → **Bagikan**.
3. Pasang PIN untuk Admin dan Supervisor di **Pengaturan**.
4. Sambungkan perangkat PIC, Supervisor, dan Manager (cukup sekali per perangkat). PIC yang punya cadangan: masuk sebagai dirinya, lalu pulihkan dari tab **Data**.
5. Terakhir, **import ulang file Informasi Rak terbaru**. Pemulihan cadangan menimpa data rak bersama untuk area yang dipulihkan. Ini juga mengisi rak dari area tambahan, yang terlewat bila cadangan dipulihkan sebelum pengaturannya.

Riwayat perubahan pengaturan lama tidak ikut dipindahkan (tetap ada di file cadangan).

## 4. Cek berhasil

1. Tab **Data**: kartu **Master item (Supabase)** menampilkan `N item · diperbarui <waktu>`.
2. Tab **Rak** → buka rak → **+ Barang lain**: daftar berisi item dari Supabase.
3. Data bersama, pakai dua HP: PIC menyimpan satu rak, Dashboard Manager berubah dalam beberapa detik.
4. Buat file adjustment dari data uji dan periksa hasil unggahnya di WMS uji, termasuk barang dengan stok desimal.

## Batasan yang perlu diketahui

- Semua pemegang akun tim bisa membaca dan mengubah seluruh data bersama. PIN dan batas area PIC dijaga aplikasi, bukan database. Ganti kata sandi bila ada anggota keluar.
- Tidak ada izin hapus lewat aplikasi, tetapi isi dokumen bisa ditimpa. Siapkan cadangan berkala.
- Setiap kali aplikasi dibuka, seluruh isi data bersama diunduh ulang. Pantau egress seiring riwayat bertambah.
- Mematikan data bersama: hapus `SUPABASE_SYNC` lalu Redeploy. Data di database tetap ada.

## Kalau gagal

| Yang tampil | Penyebab | Perbaikan |
|---|---|---|
| "Belum tersambung ke Supabase" | Variabel belum terisi / belum redeploy | Isi `SUPABASE_URL` + `SUPABASE_ANON_KEY` → **Redeploy** |
| Tidak ada form "Sambungkan ke data bersama" | `SUPABASE_SYNC` belum diisi, atau branch lama yang di-deploy | Isi `SUPABASE_SYNC=1`, cek Production Branch, **Redeploy** |
| "Email atau password salah" | Akun tim salah / belum di-confirm | Cek di **Authentication → Users** |
| "Akun ini belum didaftarkan di tabel so_members" | Email di baris bawah `sync.sql` tidak sama | Ganti email, jalankan ulang `sync.sql` |
| "Tabel belum dibuat" | `sync.sql` belum dijalankan | Jalankan `sync.sql` |
| "akses ditolak (cek kunci dan kebijakan RLS)" | Kunci salah, atau `schema.sql` belum dijalankan | Salin ulang kunci; jalankan `schema.sql` |
| "tabel tidak ditemukan" | Tabel master belum dibuat / nama beda | Jalankan `schema.sql`; atau set `SUPABASE_TABLE` |
| "data belum lengkap (x dari y)" | Koneksi putus saat mengambil master | Ketuk **Muat ulang master** |
| Build gagal dengan pesan `gen-config` | Kunci service_role/secret, URL bukan `https://…`, atau hanya satu variabel terisi | Ikuti pesan di log build |
| Tampilan lama setelah deploy | Cache browser / Service Worker | Muat ulang paksa |

## Cara kerja (untuk engineer)

- `web/scripts/gen-config.mjs` (dijalankan `npm run build`) membuat `dist/supabase-config.json` dari env. Tanpa env, dipakai `web/public/supabase-config.json` bawaan (kosong). Aplikasi membacanya **saat jalan** (`store/master.ts`, `store/cloud.ts`).
- Nama env yang dikenali: URL `SUPABASE_URL | NEXT_PUBLIC_SUPABASE_URL | VITE_SUPABASE_URL`; kunci `SUPABASE_ANON_KEY | NEXT_PUBLIC_SUPABASE_ANON_KEY | VITE_SUPABASE_ANON_KEY | SUPABASE_PUBLISHABLE_KEY | NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; opsional `SUPABASE_TABLE`, `SUPABASE_SYNC`.
- Kunci anon memang publik. Master item hanya punya kebijakan **select** (bisa dibaca siapa pun yang punya kunci). Tabel data bersama (`so_docs`) hanya bisa diakses akun yang login dan terdaftar di `so_members`.
- `vercel.json`: `/assets/*` immutable 1 tahun; `sw.js` no-cache; `supabase-config.json` no-store.
- Tes: `npm run test:config`, `npm run test:supabase` (master item), `npm run test:cloud` (data bersama; isi `PGREST_URL` dan `JWT_SECRET` untuk memakai PostgreSQL + PostgREST asli).
