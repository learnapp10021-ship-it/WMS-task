# Hubungkan Supabase + Vercel (cara paling mudah)

Total ±10 menit, tanpa menulis kode dan tanpa mengedit file. Urutannya: **Supabase dulu → Vercel → cek**.

## Yang kamu dapat
- Aplikasi tayang di alamat `https://nama-proyek.vercel.app`, otomatis di-build ulang setiap ada commit baru di GitHub.
- **Master item** (kode + nama barang untuk daftar "Barang lain") dibaca dari Supabase.

> ### Baca ini dulu: data apa yang tersimpan di mana
> Di Vercel aplikasi berjalan di **mode lokal**: hasil SO, data rak hasil impor, dan pengaturan **tersimpan di HP/browser masing-masing pengguna**, belum dibagi antar perangkat. Yang dibagi lewat Supabase saat ini **hanya master item**. Sinkron hasil SO antar PIC/Supervisor/Admin di Vercel butuh langkah lanjutan (adaptor database ke Supabase) yang **belum** dibuat. Kalau itu yang kamu perlukan, bilang saja; itu pekerjaan terpisah.

---

## Langkah 1 — Supabase (±5 menit)
1. Buka <https://supabase.com> → **New project** → isi nama, password database, pilih region terdekat (mis. Singapore) → tunggu selesai.
2. Menu **SQL Editor** → **New query** → tempel **seluruh isi** `supabase/schema.sql` dari repo → **Run**. (Membuat tabel `items_master`, mengaktifkan RLS baca-saja, dan indeks. Aman dijalankan berulang.)
3. Menu **Table Editor** → tabel `items_master` → **Insert → Import data from CSV** → pilih file master kamu. Format kolom: `code`, `name` (contoh: `supabase/items_master_template.csv`).
4. Menu **Project Settings → API**. Catat dua nilai:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public** key (diawali `eyJ…`, atau `sb_publishable_…` untuk proyek baru).

⚠️ Jangan pakai kunci **service_role** / **secret**. Build akan sengaja **gagal** bila kunci itu terdeteksi, supaya tidak pernah sampai ke browser.

## Langkah 2 — Vercel (±3 menit)
1. Buka <https://vercel.com> → **Add New… → Project** → **Import** repo GitHub `WMS-task`.
2. **Jangan ubah pengaturan build apa pun**: sudah diatur oleh `vercel.json` di root repo (install, build, folder keluaran, header cache).
3. Buka bagian **Environment Variables**, tambah dua baris:

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | Project URL dari langkah 1 |
   | `SUPABASE_ANON_KEY` | anon public key dari langkah 1 |

4. Klik **Deploy**. Selesai kira-kira 1 menit.

**Lebih ringkas lagi (tanpa salin-tempel):** di Vercel buka **Integrations → Supabase → Add**, pilih proyek Supabase tadi. Vercel mengisi variabel `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` sendiri, dan build ini sudah mengenali nama itu. Lalu **Redeploy**.

## Langkah 3 — Cek berhasil
1. Buka alamat Vercel → masuk sebagai pengguna mana saja → tab **Data**.
2. Kartu **Master item (Supabase)** harus menampilkan `N item · diperbarui <waktu>`.
3. Di tab **Rak**, buka satu rak → **+ Barang lain** → daftar harus berisi item dari Supabase.

## Kalau gagal
| Yang tampil di kartu Master item | Penyebab | Perbaikan |
|---|---|---|
| "Belum tersambung ke Supabase" | Variabel belum terisi / belum redeploy | Isi `SUPABASE_URL` + `SUPABASE_ANON_KEY` → **Redeploy** |
| "akses ditolak (cek kunci dan kebijakan RLS)" | Kunci salah, atau SQL langkah 1.2 belum dijalankan | Salin ulang anon key; jalankan `schema.sql` |
| "tabel tidak ditemukan" | Tabel belum dibuat / nama beda | Jalankan `schema.sql`; atau set `SUPABASE_TABLE` |
| "data belum lengkap (x dari y)" | Koneksi putus saat mengambil; aplikasi sengaja menolak data terpotong | Ketuk **Muat ulang master** |
| Build Vercel gagal dengan pesan `gen-config` | Kunci service_role/secret, URL bukan `https://…`, atau hanya satu variabel terisi | Ikuti pesan di log build |
| Tampilan lama masih muncul setelah deploy | Cache browser / Service Worker | Muat ulang paksa; versi baru selalu diambil duluan saat online |

## Cara kerja (untuk engineer)
- `web/scripts/gen-config.mjs` (dijalankan oleh `npm run build`) membuat `dist/supabase-config.json` dari env. Tanpa env, dipakai `web/public/supabase-config.json` bawaan (kosong). Aplikasi membaca file ini **saat jalan** (`store/master.ts`), jadi ganti kunci = ubah env + Redeploy, tanpa ubah kode.
- Nama env yang dikenali: URL `SUPABASE_URL | NEXT_PUBLIC_SUPABASE_URL | VITE_SUPABASE_URL`; kunci `SUPABASE_ANON_KEY | NEXT_PUBLIC_SUPABASE_ANON_KEY | VITE_SUPABASE_ANON_KEY | SUPABASE_PUBLISHABLE_KEY | NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; tabel opsional `SUPABASE_TABLE`.
- Kunci anon memang publik (terlihat di browser). Keamanannya ada di RLS: `items_master` hanya punya kebijakan **select**, jadi tidak ada yang bisa menulis lewat kunci ini. Ubah master lewat dashboard Supabase.
- `vercel.json`: `/assets/*` immutable 1 tahun (nama berhash); `index.html` default Vercel (revalidate); `sw.js` no-cache; `supabase-config.json` no-store. Kompresi gzip/brotli dan CDN edge disediakan Vercel otomatis.
- Tes: `npm run test:config` (generator + pengaman kunci), `npm run test:supabase` (PostgREST tiruan: paging paralel, Content-Range, TTL, retry 503, data terpotong, 401).
