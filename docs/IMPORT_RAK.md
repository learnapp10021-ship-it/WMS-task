# Import Informasi Rak (Admin/PIC)

Kode: `web/src/domain/parse.ts` (baca file), `web/src/store/data.ts` (`parseRack`, `dropPlan`, `proc`), `web/src/store/sync.ts` (kirim/terima). Tes: `npm test` (`tests/import.mjs`), `npm run test:import` (UI).

## Yang diterima
- **File**: `.xlsx/.xls` (sheet pertama yang berisi tabel Informasi Rak lengkap, bukan selalu sheet pertama), `.csv/.txt/tempel`.
- **Pemisah** CSV/TSV dikenali dari baris-baris data (yang paling konsisten), jadi baris judul/keterangan di atas header tidak mengacaukan.
- **Encoding**: UTF-8, UTF-8+BOM, UTF-16 (Excel "Unicode Text"), dan Windows-1252 (otomatis).
- **Judul kolom** (tidak peka huruf besar/kecil, spasi/underscore/NBSP disamakan): `Rak`/`Kode Rak`, `Area`/`Kode Area`, `Kode Item`/`Kode Barang`/`SKU`, `Nama Item`/`Nama Barang`, `Onhand`/`Qty Onhand`/`Stok`. "Nama Gudang", "Nama Area" dst. tidak pernah dipakai sebagai nama barang.

## Aturan
- Import **mengganti** semua rak yang belum SO di area yang ada di file; area lain tidak berubah; rak yang sudah SO dilewati (docs/SO_HARIAN.md).
- **Pengaman**: bila sebuah area akan menyusut ≥ 30% dan ≥ 5 rak, ada dialog konfirmasi ("Area A1: 120 → 3 rak"). Batal = data tidak berubah.
- Baris dengan area belum terdaftar / di luar area tugas / **area nonaktif** dilewati dan dihitung di pesan.

## Sinkron ke perangkat lain (`so_racks/AREA_i`)
- Versi data (`rackUpd`) selalu **lebih besar** dari versi yang sudah diketahui, jadi jam HP yang meleset tidak membuat hasil import diabaikan perangkat lain.
- Pengirim membaca versi di server dulu. Import/pulihkan cadangan (**force**) menang atas versi lebih baru dengan menaikkan versinya; kirim ulang / coba lagi / pengiriman awal (**tanpa force**) tidak pernah menimpa data yang lebih baru.
- Penerima hanya memakai versi yang **lengkap** (semua potongan). Unggahan yang terputus tidak diterima setengah-setengah; pemiliknya melengkapi saat aplikasi dibuka lagi (versi sama tetapi setengah jadi).
- `forEach(uploadArea)` dilarang: indeks akan terbaca sebagai `force`. Selalu `(a) => uploadArea(a, ...)`.
