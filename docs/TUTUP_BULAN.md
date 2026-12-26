# Tutup bulan per area

Tombol manual di **Monitor → Tutup bulan per area** (Admin saja). Berlaku untuk deadline bulanan (untuk mingguan/harian disebut "periode"; deadline "sekali" tidak punya periode berikutnya).

## Alur
1. Tiap area menampilkan progres rak bulan berjalan. Tombol **Tutup & lanjut** hanya aktif bila **semua rak area itu sudah di-SO (100%)**.
2. Dialog konfirmasi menyebut bulan yang ditutup, jumlah rak dan selisih, dan bulan berikutnya.
3. Setelah ditutup: hasil bulan itu masuk **Arsip** (area, bulan, rak, selisih, waktu, siapa), dan area itu langsung mulai **0 rak** untuk bulan berikutnya, walau bulan kalender berjalan belum berakhir.
4. Area lain tidak terpengaruh. Hasil bulan yang ditutup tidak berubah lagi, termasuk angka di Monitor/Dashboard.

## Aturan
- Hasil SO sesudah penutupan dihitung milik periode berikutnya. Saat bulan kalender berganti, hasil itu ikut bulan baru (tidak hilang, tidak dobel).
- Hasil yang belum di-adjust tetap ada di halaman Hasil, lama maupun baru.
- **Batalkan** penutupan hanya bisa selama area itu belum mengerjakan rak untuk bulan berikutnya (kalau sudah, hasilnya akan tercampur).
- Batal SO rak pada area yang sudah ditutup hanya membatalkan hasil rak itu; arsip tidak ikut.
- Data dicek ulang setelah dialog (PIC/perangkat lain bisa mengubah data) sebelum benar-benar menutup.

## Penyimpanan
Entri log `a:"tutup"` (`area`, `cycle` = awal periode yang ditutup, `snap` = {n, a, dif}, `buka` = penutupan dibatalkan). Hanya menambah log, hasil SO tidak diubah. Ikut tersinkron lewat so_log; versi aplikasi lama mengabaikannya. Tampil di Riwayat dan Excel riwayat.

Tes: `npm run test:tutup`.
