# Laporan hasil per area (Dashboard)

Untuk Supervisor/Manager dan Admin. Hanya baca. Kode: `web/src/domain/kpi.ts`, `web/src/features/AreaReport.tsx`, `asOf` di `web/src/domain/derive.ts`.

## Rumus
| Indikator | Rak dihitung **sesuai** bila | Persentase |
|---|---|---|
| Kesesuaian Item | semua baris item cocok keberadaannya (item sistem ditemukan, tidak ada barang di luar sistem). Beda qty tidak dihitung | rak sesuai ÷ **total rak area** |
| Stock per Bin | semua qty fisik sama persis dengan sistem dan tidak ada barang di luar sistem | rak sesuai ÷ **total rak area** |

- **Total rak area** = yang terbesar antara *jumlah rak master* (Pengaturan → Area & Rak) dan jumlah rak di data. Bila keduanya berbeda, kartu area menampilkan peringatan.
- Setiap rak berstatus Sesuai, Tidak sesuai, atau Belum dicek. Rak yang belum dicek ikut menjadi pembagi.
- Belum ada rak dicek: tampil `–`, bukan 0%.
- Warna: hijau ≥ 98%, kuning ≥ 95%, merah di bawahnya. Selama masih ada rak belum dicek, kuning/merah hanya muncul bila target sudah tidak mungkin tercapai.
- Persen dibulatkan ke bawah satu desimal.

Contoh: area M, 10 rak sesuai item dan 13 tidak, dari 23 rak → 10 ÷ 23 = 43,4%.

## Laporan harian untuk atasan
Kartu **Laporan harian** di bagian atas Dashboard (kode: `web/src/domain/report.ts`, `web/src/lib/reportImage.ts`, `web/src/store/report.ts`):
- **Bagikan gambar**: PNG lebar 1080 berisi persentase semua area dan per area. Di HP membuka lembar bagikan (mis. WhatsApp); bila tidak didukung, gambar diunduh.
- **Salin teks**: teks siap tempel di WhatsApp, termasuk daftar rak yang itemnya tidak sesuai (maksimal 8 per area).
- Isi mengikuti tanggal yang dipilih; angka dan rumus sama dengan Dashboard. "Per Bin" = Stock per Bin.
- Laporan mencantumkan bila angka masih sementara, bila datanya hanya dari perangkat ini, atau data contoh (demo).
- Tidak terkirim otomatis: pengguna mengetuk tombol lalu memilih penerima.

## Posisi per tanggal
Angka tanggal D = hasil dalam periode siklus utama yang memuat D, memakai catatan sampai akhir hari D. SO ulang atau pembatalan sesudahnya tidak mengubah angka hari D. Daftar rak dan jumlah master memakai kondisi **sekarang**.
Siklus mingguan mulai dari nol di awal periode; tombol "Lihat hasil akhir periode lalu" muncul bila periode berjalan belum ada hasil.

## Perubahan dari versi sebelumnya
- Kesesuaian Item dulu dihitung per baris item dan pembaginya hanya rak yang selesai. Angka baris item masih ada di "Lihat rak bermasalah".
- Stock per Bin dulu dibagi rak yang selesai; sekarang dibagi total rak area.

## Batasan
Di mode lokal (mis. Vercel atau GitHub Pages) data hanya ada di perangkat masing-masing, jadi Manager tidak melihat hasil dari HP PIC. Perlu penyimpanan bersama (host Claude, atau adaptor database yang belum dibuat).

## Tes
`npm test` (rumus) dan `node tests/report.cjs` (tampilan, butuh `build:offline` + Playwright).
