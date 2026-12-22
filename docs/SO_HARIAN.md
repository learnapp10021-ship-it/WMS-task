# SO dicicil per hari

Permintaan 1 Des 2026: tugas (mis. 36 rak) dikerjakan bertahap, ada tombol **Simpan SO hari ini**, setelah itu data WMS di-import lagi,
dan yang dibaca dari import hanya rak yang belum SO.

## Alur PIC
1. Beranda: **Tugas · Hari ini · Selesai · Sisa**, batas, dan saran rak per hari.
2. SO beberapa rak (**Mulai SO** atau pilih di tab Rak).
   Tab Rak: **Belum SO** (bawaan, hanya rak yang masih open) · **Selesai** · **Semua**.
   SO ulang: buka rak dari **Selesai**, ubah angkanya, lalu **Simpan SO ulang** (rak yang sudah disimpan: lihat Aturan).
3. **Simpan SO hari ini (N)** → konfirmasi → halaman **Hasil** menampilkan file adjustment untuk N rak itu saja. Unduh Tahap 1, lalu Tahap 2.
4. Sisa rak berstatus **Perlu import**. Import tarikan WMS terbaru di tab **Data** (oleh PIC atau Admin), lalu **Lanjut SO**.

## Aturan
- **Import hanya memperbarui rak yang belum SO pada siklus utama.** Rak yang sudah SO tidak diubah dan tidak dihapus, walau tidak ada di file.
  Berlaku untuk PIC dan Admin. Rak belum SO diperlakukan seperti sebelumnya (diganti isi file; yang tidak ada di file dihapus).
- **Simpan** mencakup semua hasil di area PIC pada siklus berjalan yang belum pernah disimpan, termasuk dari hari sebelumnya.
- Setelah disimpan, rak belum SO di area PIC tidak bisa dikerjakan sampai data area itu di-import ulang. Berlaku juga bila siklus sudah berganti.
- **Hasil** (PIC): otomatis memilih "Belum disimpan", atau simpanan terakhir. Simpanan lama dan "Semua rak siklus ini" bisa dipilih
  (dengan peringatan jangan upload ulang). Admin/Supervisor: bawaan "Semua", bisa memilih per simpanan.
  Pemilih baru tampil setelah ada simpanan; tanpa simpanan, halaman Hasil seperti sebelumnya.
- **Hitung ulang rak yang sudah disimpan:** bila filenya sudah di-upload ke WMS, ketuk **Batalkan SO rak ini**, import data terbaru, lalu SO lagi
  (stok sistem ikut terbaru). Menyimpan ulang langsung meminta konfirmasi, karena selisihnya masih dihitung dari stok lama.
- Rak yang dibatalkan atau di-SO ulang tidak ikut lagi di file simpanan lamanya.

## Data
Catatan simpan disimpan bersama riwayat SO (`so_log`, `a: "simpan"`, `ids` = hasil yang ikut, `upd` = versi data rak per area saat disimpan),
jadi ikut tersinkron dan masuk cadangan. Tidak ada koleksi atau tabel baru, dan format file adjustment tidak berubah.
Versi aplikasi lama mengabaikan catatan ini. "Data baru" dikenali dari versi data rak yang naik (`rackUpd`), bukan dari jam HP.

## Yang perlu diperhatikan
- Saat pertama memakai versi ini di tengah siklus, hasil yang sudah dikerjakan masih dianggap **belum disimpan**.
  Bila sebagian sudah di-upload ke WMS, jangan upload ulang barisnya.
- Aplikasi tidak bisa memastikan file yang di-import adalah tarikan terbaru. Memulihkan cadangan juga dianggap data baru.

## Tes
`npm run test:harian` (36 rak, dua hari, di ukuran HP dan desktop; butuh `build:offline` + Playwright). Ikut dalam `npm run test:ui`.

## Adjustment oleh Admin (tim SO 24 jam)
- Hasil > Admin: bawaan **Belum di-adjust** = semua rak selesai SO dari semua PIC yang belum ditandai di-upload, tanpa menunggu PIC menekan Simpan SO hari ini. Papan per PIC menunjukkan selesai / belum / sudah di-adjust / selisih; ketuk nama PIC untuk menyaring.
- Setelah Tahap 1 lalu Tahap 2 di-upload ke WMS, Admin menekan **Tandai sudah di-upload**. Rak itu tidak ikut file berikutnya. **Buka lagi** (Riwayat adjustment) membatalkan tanda bila file belum jadi di-upload.
- Tanda disimpan sebagai entri log `a:"adj"` (`ids`, `buka`), terlihat di Riwayat dan ikut cadangan. Versi aplikasi lama mengabaikannya. Supervisor hanya melihat.
- Rak yang di-SO ulang setelah di-adjust diberi peringatan: selisihnya dihitung dari stok WMS yang tersimpan, jadi import data terbaru dulu.
- Siklus lalu yang masih punya rak belum di-adjust diberi pengingat.
- **Kunci unduh (Admin):** setelah file Tahap 1 atau Tahap 2 diunduh atau disalin, tombolnya mati ("Sudah diunduh", lengkap dengan waktu dan nama) agar tidak ter-upload dua kali ke WMS. Kunci tercatat di log (`a:"adj"`, `dl`), jadi bertahan setelah muat ulang dan terlihat di semua perangkat. Hasil baru yang belum pernah diunduh membuka tombolnya lagi, dan file hanya berisi hasil baru itu. **Unduh ulang…** (dengan konfirmasi) membuka kunci bila file gagal atau hilang dan belum di-upload. Kunci hanya berlaku untuk Admin; PIC dan Supervisor tidak terpengaruh.
