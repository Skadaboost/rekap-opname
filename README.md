# Sistem Rekap Opname

Aplikasi web (React + Vite) untuk mengubah **PDF laporan presensi** menjadi
**rekap opname harian (Excel)** dan **Berita Acara absensi bermasalah (Word)**.
Semua proses berjalan di browser; tidak ada data yang dikirim ke server.

## Alur pemakaian

Aplikasi terbagi dalam 4 tab: **Rekap**, **Master Pekerja**, **Riwayat**, dan
**Pengaturan**. Di tab Rekap, penunjuk langkah (Upload PDF → Periksa & lengkapi →
Export & cetak) dan daftar "yang perlu diperiksa" menunjukkan apa yang masih
kurang, masing-masing dengan tombol untuk menyelesaikannya. Di HP, tabel rekap
tampil sebagai kartu per pekerja.

1. **Upload PDF presensi** (tarik file ke area upload atau klik untuk memilih). Aplikasi langsung mencocokkan hasil bacaannya dengan
   ringkasan di header PDF (Total Presensi, Tidak Absen Pulang, Jumlah Hari).
   Kalau tidak cocok, muncul peringatan merah.
2. **Master Pekerja**. Nama dari PDF yang belum terdaftar (dan pekerja yang
   upahnya masih 0) dilengkapi sekaligus lewat "Isi Data Pekerja": unit,
   jabatan, upah, dan hak UM per pekerja, dengan isi cepat untuk semua baris.
   Rekening dilengkapi di tab Master Pekerja (ada kotak pencarian).
3. **Edit tabel**. Rekap tersimpan otomatis, jadi aman walaupun halaman
   di-refresh. Sel kosong berarti 0. Klik/ketuk sel untuk melihat jam masuk dan
   pulang. Kolom nama dan total tetap terlihat saat tabel digeser. Sel yang
   diedit berwarna ungu (nilai asli dari PDF terlihat di info sel dan di
   komentar sel Excel). Hari Minggu/libur berwarna abu-abu, dan
   lembur di atas batas berwarna oranye.
4. **Input Kartu Amano**. Saat aplikasi absensi error atau HP pekerja
   bermasalah, pekerja absen dengan kartu Amano. Salin jam dari kartu untuk hari
   yang scan-nya tidak lengkap (format bebas: `18:00`, `18.00`, `1800`,
   `24.10` = 00:10). Jam aplikasi tetap diutamakan, dan kartu hanya mengisi yang
   kosong. Lembur dihitung ulang, sel menjadi hijau toska, dan hari tersebut
   tetap masuk Berita Acara (catatan kartu, mis. "APK ERROR", menjadi alasan).
   Hari yang tidak ada sama sekali di aplikasi juga bisa ditambahkan.
5. **Cetak** (menu "Cetak ▾" dan tombol utama "Preview & Export Excel"):
   - **Berita Acara** (per pekerja atau gabungan), dengan kolom Alasan dan
     pilihan mengisi hari/tanggal pembuatan otomatis.
   - **Slip Gaji** per pekerja (2 slip per halaman A4).
   - **Excel** dengan format sheet *Absen HK WS* dan *Rekap HK WS* (sama dengan
     workbook opname harian): *Absen HK WS* ("Rekap Absensi") berisi tanggal
     asli di header, satu tabel per unit kerja, absen H/L, total hari, total
     lembur, dan porsi uang makan (tanpa upah); *Rekap HK WS* ("Rekap Upah
     Tenaga Harian") berisi upah dan rekening, dengan rumus Excel aktif
     (Rekap mengambil jumlah hari, lembur, dan UM dari sheet Absen), dengan
     4 penandatangan (Kepala Workshop bisa dikosongkan di Pengaturan). Kolom
     "Unit Kerja" berisi Jabatan pekerja (mis. OB, Checker) bila diisi di Master. Tombol "Preview & Export Excel"
     menampilkan **Preview Rekap Upah** dulu: upah per pekerja dikelompokkan
     per unit, lengkap dengan subtotal, total, terbilang, dan daftar hal yang
     perlu diperiksa. File baru dibuat setelah dikonfirmasi dari preview. Setiap export juga disimpan ke
     **Riwayat Rekap** (ringkasan per periode dan tren lembur). Untuk menyimpan ke Riwayat tanpa
     membuat file Excel, pakai tombol **Simpan ke Riwayat**; menyimpan ulang periode yang sama
     memperbarui riwayatnya. Bila penyimpanan browser penuh, muncul pesan agar membuat backup lalu
     menghapus periode lama. Dari Riwayat,
     slip gaji periode lama bisa di-download lagi (semua pekerja lewat tombol
     "Slip Gaji", atau per pekerja dari "Detail") memakai tarif dan rekening
     yang tersimpan saat export. File **Excel** periode itu juga bisa
     di-download ulang (tombol "Excel"), sama persis dengan saat export, karena
     absen harian ikut disimpan. Riwayat yang tersimpan sebelum fitur ini hanya
     berisi total, jadi Excel-nya dibuat dengan upload ulang PDF-nya.
     Di "Detail", klik nama pekerja untuk melihat **rincian per tanggal**: jam
     masuk/pulang hasil scan, status absen, kartu Amano, edit manual (beserta
     nilai semula), dan alasan Berita Acara. Alasan BA yang dicetak setelah
     export langsung ikut tercatat di Riwayat periode itu.
6. **Cek Peraturan** (hanya informasi). Tombol "Cek Peraturan" di tab Rekap
   membandingkan rekap dengan peraturan ketenagakerjaan (PP 35/2021, PP 36/2021
   jo. PP 51/2023, UU 27/2026): lembur lebih dari 4 jam/hari atau 18 jam/minggu,
   upah lembur di bawah ketentuan (upah sejam = upah harian × 25 atau × 21 ÷ 173;
   jam pertama 1,5×, berikutnya 2×; hari Minggu/libur 2×/3×/4×), upah di bawah UMK,
   dan pekerja harian lepas yang bekerja ≥ 21 hari/bulan selama 3 bulan berturut-turut
   (dihitung dari Riwayat). Sistem hari kerja dan UMK diatur di tab Pengaturan.
   Fitur ini **tidak mengubah** rumus perusahaan: upah, Excel, slip gaji, dan
   Riwayat tetap memakai tabel jam lembur, tarif lembur per jam, dan aturan uang
   makan yang sudah ditetapkan.
7. **Backup**. Di tab Pengaturan, "Download Backup" menyimpan master pekerja,
   pengaturan, dan riwayat dalam satu file. File backup lama (hanya master) tetap bisa di-restore.

Semua data tersimpan di browser (`localStorage`), jadi **rutin lakukan backup**.

## Aturan perhitungan

| Jam pulang (shift pagi) | Lembur |
| --- | --- |
| 17.xx | 1 jam |
| 18.xx – 19.xx | 2 jam |
| 20.xx – 23.xx | 3 – 6 jam |
| 00.xx – 01.xx (lewat tengah malam) | 7 jam |
| 02.xx – 05.xx | 8 – 11 jam |
| ≥ 06.xx | 12 jam |

- Menit :55–:59 dibulatkan ke jam berikutnya.
- Uang makan (khusus pekerja yang berhak): lembur ≥ 4 jam = 1, ≥ 7 jam = 2,
  ≥ 12 jam = 3 porsi.
- Scan tunggal sebelum *batas scan masuk* (default 12.00) dianggap jam masuk,
  sesudahnya dianggap jam pulang. Hari tanpa scan masuk/pulang ditandai
  **merah** dan otomatis masuk Berita Acara.
- Jam masuk ≥ *batas shift malam* (default 15.00) ditandai **kuning**: lembur
  shift malam diisi manual.
- Mengisi H = 0 otomatis mengosongkan lembur & uang makan hari itu.
- Hari kerja (H) dihitung dari jam efektif (jam kerja 08.00–16.00, istirahat
  12.00–13.00 tidak dihitung): ≥ 7 jam = 1, 4 sampai kurang dari 7 jam = 0,5,
  kurang dari 4 jam = 0. Masuk sampai 08.00 + *toleransi terlambat* (default
  60 menit) dianggap 08.00. Hari dengan scan tidak lengkap, shift malam, atau
  pulang lewat tengah malam tetap H = 1. Nilai H tetap bisa diubah manual.
- Peringatan lembur berlebih: lembur > *batas harian* (default 6 jam) selama
  *N hari kerja berturut-turut* (default 3). Hari tidak masuk tidak memutus
  hitungan.
- Hari Minggu dan tanggal libur (diisi di Pengaturan) hanya **ditandai**; tarif
  upah tidak berubah.

## Pengembangan

```bash
npm ci          # pasang dependensi sesuai package-lock.json
npm run dev     # server pengembangan
npm test        # unit test logika rekap (node:test)
npm run lint
npm run build
npm run deploy  # publish ke GitHub Pages
```

Struktur utama:

- `src/utils/rekap.js`: parsing teks PDF, aturan lembur & uang makan
- `src/utils/pekerja.js`: master pekerja, pencocokan nama, validasi restore
- `src/utils/pengaturan.js`: pengaturan aplikasi
- `src/utils/gaji.js`: perhitungan gaji (dipakai Excel, slip, riwayat)
- `src/utils/kalender.js`, `sesi.js`, `riwayat.js`, `backup.js`
- `src/utils/exportExcel.js`, `exportDoc.js`, `exportSlip.js`: file Excel & Word
- `test/`: unit test
