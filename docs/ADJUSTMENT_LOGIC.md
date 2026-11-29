# Logika SO Adjustment: 2 tahap

Sumber aturan: ketentuan bisnis (30 Nov 2026). Kode: `web/src/domain/adjust.ts` (`buildFrom`). Tes: `web/tests/adjust.mjs`.

## Aturan
**Tahap 1 – Kesesuaian item WMS.** Bila item WMS tidak sesuai dengan barang fisik, keluarkan **seluruh qty** item WMS yang salah itu. Bila item sudah sesuai, Tahap 1 dilewati.

**Tahap 2 – Aktual** (dikerjakan setelah Tahap 1 selesai):
- item aktual tidak sesuai → sesuaikan menjadi item yang benar;
- qty aktual berbeda → sesuaikan stok berdasarkan qty aktual;
- item dan qty sudah sesuai → tidak ada adjustment.

Hanya ada 2 tahap. Tahap 1 khusus koreksi item WMS yang salah; Tahap 2 memfinalkan kesesuaian item dan qty terhadap kondisi fisik.

## Pemetaan ke 3 berkas WMS (format kolom tidak berubah)
| Situasi pada satu baris item di rak | Tahap | Berkas | Isi |
|---|---|---|---|
| Item ada di WMS, **tidak ada fisiknya** (sys > 0, aktual 0) | 1 | `adjust_item_1_NOL` | Qty 0 = NOL-kan (seluruh qty keluar, setara −qty WMS) |
| Item fisik **tidak ada di WMS** (ditambah lewat "Barang lain", aktual > 0) | 2 | `adjust_item_2_AKTUAL` | Qty = aktual |
| Item benar, **qty beda** | 2 | `adjust_stock` | Qty = aktual − sistem |
| Item dan qty sama | – | (tidak ada) | – |

Rak tipe **Stock** ("Selisih saja") hanya menghasilkan `adjust_stock` (selisih qty); tidak berubah.
Urutan upload: file Tahap 1 sampai selesai, baru file Tahap 2. Tahap 1 kosong = dilewati.

## Contoh (semuanya ada di `tests/adjust.mjs`)
1. WMS `DL 3` = 300, aktual `D4` = 400 → Tahap 1: `DL 3` dikeluarkan (Qty 0). Tahap 2: `D4` = 400.
2. WMS 9.000, aktual 8.000 → Tahap 1 dilewati. Tahap 2: −1.000.
3. WMS 500, aktual 600 → Tahap 1 dilewati. Tahap 2: +100.

## Apa yang berubah dari versi sebelumnya
Dulu, rak tipe **Item** menolkan **semua** item WMS di rak itu (termasuk yang sudah sesuai) lalu menginput ulang seluruh item aktual. Sekarang item yang sudah sesuai **tidak disentuh**, dan item sesuai yang qty-nya beda hanya disesuaikan selisihnya (berkas Stock). Efeknya: berkas Tahap 1 lebih kecil, tidak ada momen stok item benar jadi 0, dan hasil akhir tetap sama dengan hitungan fisik.

Catatan:
- Kolom Qty berkas Tahap 1 tetap **0** (NOL-kan), sesuai format WMS yang sudah ada. Efeknya sama dengan "−qty WMS" pada aturan.
- Jumlah rak "koreksi Stock / Item" di halaman Hasil tetap dihitung per tipe rak, bukan per berkas.
- Berkas yang diunduh sebelum pembaruan ini (logika lama) dan berkas baru untuk siklus yang sama **tidak boleh sama-sama di-upload**: isinya berbeda untuk rak tipe Item.

## Bukti
`tests/adjust.mjs`: contoh di atas + 6.000 rak acak (tipe Stock dan Item) dengan simulasi WMS (Tahap 1 → Tahap 2): stok akhir tiap item **selalu sama** dengan hitungan fisik; item sesuai tidak muncul di berkas mana pun; Tahap 1 berisi persis item WMS yang tidak ada fisiknya.
`tests/parity.mjs` tetap membandingkan `build()` dengan HTML lama untuk skenario **tanpa** rak tipe Item (logika Stock tidak berubah).
