# Sistem Rekap Opname

Aplikasi web (React + Vite) untuk mengubah **PDF laporan presensi** menjadi
**rekap opname harian (Excel)** dan **Berita Acara absensi bermasalah (Word)**.
Semua proses berjalan di browser; tidak ada data yang dikirim ke server.

## Alur pemakaian

1. **Master Pekerja**: isi nama, unit kerja, upah harian, upah lembur, hak uang
   makan, dan rekening. Data tersimpan di browser (`localStorage`), jadi
   **rutin lakukan Export Data (Backup)**.
2. **Pengaturan**: nama perusahaan/proyek, kota, nominal uang makan, batas jam,
   dan penandatangan.
3. **Upload PDF presensi**: tabel H (hadir) & L (jam lembur) per tanggal bisa
   diedit. Arahkan kursor ke sel untuk melihat jam masuk/pulang.
4. **Cetak Berita Acara** (per pekerja atau gabungan 1 file) dan
   **Export ke Excel** (sheet *Absen* dan *Rekap*).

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
- `src/utils/exportExcel.js`, `src/utils/exportDoc.js`: file Excel & Word
- `test/`: unit test
