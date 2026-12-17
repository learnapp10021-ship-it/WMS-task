# Pantauan area

Area yang sedang **dipantau**: diperiksa ulang (SO) dengan **deadline sendiri**, terpisah dari jadwal rutin (SO Mingguan dll). Bawaan deadline **7 hari** dari tanggal mulai.

Kode: `domain/watch.ts` (logika murni), `domain/derive.ts` (`watchRows`, peringatan di `alerts()`), `store/watch.ts` (simpan/hentikan/pengaturan), `features/Pantauan.tsx` (menu), `features/WatchSheet.tsx` (panel tambah/ubah). Tes: `node tests/watch.mjs`, `npm run test:watch`.

## Siapa bisa apa
| Peran | Menu Pantauan |
|---|---|
| Admin | lihat + **Tambah**, **Ubah**, **Perpanjang +7 hari**, **Hentikan**, dan **Pengaturan pantauan** |
| Supervisor | lihat kemajuan (tanpa tombol ubah) |
| PIC | tidak ada menu; menerima peringatan pantauan areanya di Beranda/notifikasi |

## Cara kerja
- Satu area hanya boleh punya **satu pantauan aktif**. Panel Tambah hanya menawarkan area aktif yang belum dipantau.
- Isian: **Area**, **Mulai dipantau** (bawaan hari ini), **Deadline** (bawaan mulai + durasi bawaan; chip 7/14/30 hari), **Catatan** (opsional, 120 huruf). Deadline berlaku **sampai akhir hari** (23:59).
- **Kemajuan** = rak aktif area itu yang **selesai SO sejak tanggal mulai** ÷ jumlah rak aktif area. SO sebelum tanggal mulai tidak dihitung. Kartu juga menampilkan Kesesuaian Item dan Stock per Bin dari rak yang sudah selesai (definisi: docs/ADJUSTMENT_LOGIC.md dan `domain/kpi.ts`).
- **Status**: Belum mulai · Belum ada rak selesai · Berjalan · Mendekati deadline · **Lewat deadline** · Selesai (semua rak) · Dihentikan.
- **Perpanjang +7 hari** memperpanjang dari deadline yang **tersimpan** (atau dari hari ini bila sudah lewat), bukan dari isi kolom.
- **Hentikan** menutup pantauan; riwayat SO tidak terhapus. 8 pantauan terakhir yang dihentikan tampil di bawah.

## Pengaturan pantauan (Admin, di menu Pantauan)
- **Durasi bawaan** (hari, 1–60; bawaan 7): dipakai untuk mengisi deadline saat menambah pantauan.
- **Ingatkan N hari sebelum deadline** (0–14; bawaan 1; **0 = tanpa pengingat**): peringatan "mendekati deadline". Peringatan **lewat deadline** selalu muncul.

## Peringatan
Masuk ke `alerts()` yang sama dengan deadline jadwal: Admin/Supervisor melihat semua (dengan nama PIC, mis. "Andi: Pantauan area A1 MELEWATI deadline 19 Des. Kurang 2 rak."); PIC hanya melihat pantauan areanya. Tidak muncul bila pantauan dihentikan atau semua rak sudah selesai.

## Data & kompatibilitas
Disimpan di konfigurasi bersama (`conf.watch`, `conf.watchDays`, `conf.watchWarn`), sehingga ikut sinkron ke semua perangkat. Setiap perubahan lewat `commit("Pantauan", …)`: hanya Admin, tercatat di Riwayat (bagian **Pantauan**). Konfigurasi lama tanpa field ini tetap valid (bawaan: tanpa pantauan, 7 hari, ingatkan 1 hari). Format kolom berkas adjustment tidak terpengaruh. `tests/parity.mjs` mengecualikan tiga field baru dari perbandingan dengan HTML lama.
