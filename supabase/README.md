# Master item di Supabase

Master item (kode + nama) disimpan sekali di Supabase. Aplikasi hanya **membaca**-nya untuk daftar pilihan "Barang lain". File adjustment tetap memakai **Kode Item** dari item yang dipilih.

## Pasang (sekali)

1. Buat project di https://supabase.com.
2. **SQL Editor** → New query → tempel isi `schema.sql` → Run. Ini membuat tabel `items_master` dengan akses baca saja untuk aplikasi.
3. **Table Editor** → `items_master` → Insert → **Import data from CSV**. Kolomnya `code` dan `name` (contoh: `items_master_template.csv`). Kode ditulis sebagai teks.
4. **Project Settings → API**: salin **Project URL** dan kunci **anon** (atau *publishable*).
5. Isi `supabase-config.json` di root situs (di branch `gh-pages`, tanpa build ulang):

```json
{ "url": "https://xxxx.supabase.co", "anonKey": "kunci-anon-atau-publishable", "table": "items_master" }
```

Buka tab **Data** di aplikasi: bagian "Master item (Supabase)" menampilkan jumlah item. Tombol "Muat ulang master" membaca ulang.

## Keamanan

- Kunci anon memang publik (terlihat di situs). Yang menjaga data adalah RLS: tabel hanya punya kebijakan `select`, jadi tidak ada yang bisa menulis lewat aplikasi.
- **Jangan** menaruh kunci `service_role` di `supabase-config.json` atau di repo.

## Perilaku

- Aplikasi memuat master saat dibuka dan menyimpan salinannya di perangkat, jadi daftar tetap muncul saat offline.
- Kalau Supabase belum diisi atau gagal, daftar memakai nama dari data import (seperti sebelumnya).
- Item baru: tambahkan di Table Editor (Insert row) atau import CSV berisi item baru saja. Kode yang sudah ada akan ditolak (kunci unik).
