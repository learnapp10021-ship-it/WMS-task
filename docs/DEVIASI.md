# Dashboard Deviasi Stock

Tab **Deviasi** (Supervisor dan Admin, hanya baca): seberapa jauh stok fisik menyimpang dari stok sistem WMS, dari hasil SO pada siklus terpilih.

## Rumus (`web/src/domain/deviasi.ts`, diuji `tests/deviasi.mjs`)
- Per baris: `selisih = aktual − sistem`. **Kurang** = sistem lebih besar, **Lebih** = aktual lebih besar. Barang di luar sistem dihitung sebagai Lebih.
- **Total deviasi** = jumlah |selisih| (kurang + lebih). **Selisih bersih** = lebih − kurang.
- **Deviasi %** = total deviasi ÷ total stok sistem pada rak yang sudah dicek, **dibulatkan ke atas** satu desimal (angka tidak pernah terlihat lebih bagus dari kenyataan). Stok sistem 0 atau belum ada rak dicek = "–".
- Warna: ≤ 2% dalam batas, ≤ 5% waspada, lebih dari itu perlu tindakan (setara target akurasi KPI 98% / 95%, lihat `docs/KPI.md`).
- Hasil SO yang dibatalkan tidak dihitung; rak yang di-SO ulang memakai hasil terbarunya (sama seperti Dashboard dan Hasil).

## Isi halaman
Filter siklus (ini/lalu) dan area · ringkasan (deviasi %, total, kurang, lebih, rak dicek, rak berdeviasi, selisih bersih, barang di luar sistem) · per area dan PIC · 10 barang paling menyimpang (digabung semua rak) · 10 rak paling menyimpang · tren harian (bila lebih dari satu hari) · **Excel** rincian per baris (urut deviasi terbesar).

Tes: `npm run test:deviasi` (angka, filter area, Excel, HP dan desktop, tanpa scroll horizontal).
