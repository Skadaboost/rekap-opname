import { test } from "node:test";
import assert from "node:assert/strict";
import { bandingkanHeader, cekLemburBerlebih, parseHeader } from "../src/utils/rekap.js";
import { jenisHari, parseHariLibur } from "../src/utils/kalender.js";
import { hitungGaji } from "../src/utils/gaji.js";
import { buatEntriRiwayat, trenLembur, upsertRiwayat } from "../src/utils/riwayat.js";
import { bacaBackup, buatBackup } from "../src/utils/backup.js";
import { buildSingleHtml } from "../src/utils/exportDoc.js";
import { buildSlipSemuaHtml } from "../src/utils/exportSlip.js";
import { buildWorkbook, SHEET_ABSEN } from "../src/utils/exportExcel.js";
import { DEFAULT_PENGATURAN } from "../src/utils/pengaturan.js";

const P = DEFAULT_PENGATURAN;
const db = [{ nama: "Andi", unitKerja: "BESI", upahHarian: 100000, upahLembur: 10000, statusUM: true }];
const tgl = ["05-12-2026", "06-12-2026", "07-12-2026", "08-12-2026"];
const andi = {
  nama: "Andi",
  tglBermasalah: [],
  absen: {
    "05-12-2026": { H: 1, L: 7 },
    "06-12-2026": { H: 0, L: 0 },
    "07-12-2026": { H: 1, L: 7, asli: { H: 1, L: 2 }, diedit: true },
    "08-12-2026": { H: 1, L: 12 },
  },
};

test("parseHeader & bandingkanHeader: label dengan token ': nilai'", () => {
  const h = parseHeader([
    "Periode", ": 03 Desember 2026 s.d. 16 Desember 2026", "Jumlah Hari", ": 12",
    "Proyek", ": Workshop Sukamaju", "Total Presensi", ": 66",
    "Rata-rata Presensi", ": 5.50", "Tidak Absen Pulang", ": 11",
  ]);
  assert.deepEqual(
    [h.totalPresensi, h.tidakAbsenPulang, h.jumlahHari, h.proyek],
    [66, 11, 12, "Workshop Sukamaju"],
  );
  const cocok = bandingkanHeader(h, { totalPresensi: 66, tidakAbsenPulang: 11, jumlahHari: 12 });
  assert.equal(cocok.semuaCocok, true);
  const beda = bandingkanHeader(h, { totalPresensi: 60, tidakAbsenPulang: 11, jumlahHari: 12 });
  assert.equal(beda.semuaCocok, false);
  assert.equal(bandingkanHeader(parseHeader(["x"]), {}).tersedia, false);
});

test("kalender: Minggu otomatis dan daftar libur", () => {
  const libur = parseHariLibur("25-12-2026, 1/1/2027;x");
  assert.deepEqual([...libur], ["25-12-2026", "01-01-2027"]);
  assert.equal(jenisHari("06-12-2026", libur), "minggu");
  assert.equal(jenisHari("25-12-2026", libur), "libur");
  assert.equal(jenisHari("07-12-2026", libur), "");
});

test("cekLemburBerlebih: hari libur/tidak masuk tidak memutus rangkaian", () => {
  const r = cekLemburBerlebih(andi, tgl, 6, 3);
  assert.deepEqual(r.hariMelebihi, ["05-12-2026", "07-12-2026", "08-12-2026"]);
  assert.equal(r.beruntunMaks, 3);
  assert.equal(r.peringatanBeruntun, true);
  assert.equal(cekLemburBerlebih(andi, tgl, 6, 0).peringatanBeruntun, false);
});

test("hitungGaji", () => {
  const g = hitungGaji(andi, db, tgl, P);
  // H 3, L 26, UM 2+2+3 = 7
  assert.deepEqual([g.H, g.L, g.UM], [3, 26, 7]);
  assert.equal(g.jumlah, 300000 + 260000 + 7 * 15000);
});

test("riwayat: periode sama ditimpa, urut terbaru dulu, tren lembur", () => {
  const e1 = buatEntriRiwayat(["01-11-2026", "14-11-2026"], [], db, P);
  const e2 = buatEntriRiwayat(tgl, [andi], db, P);
  let list = upsertRiwayat([], e1);
  list = upsertRiwayat(list, e2);
  list = upsertRiwayat(list, { ...e2, total: 1 });
  assert.deepEqual(list.map((r) => r.id), ["05-12-2026_08-12-2026", "01-11-2026_14-11-2026"]);
  assert.equal(list[0].total, 1);
  const tren = trenLembur(list);
  assert.equal(tren.periode[0].id, "01-11-2026_14-11-2026");
  assert.equal(tren.baris[0].nilai["05-12-2026_08-12-2026"].L, 26);
});

test("backup: format baru & format lama (array) tetap bisa dibaca", () => {
  const b = JSON.parse(JSON.stringify(buatBackup({ pekerja: db, pengaturan: P, riwayat: [] })));
  const hasil = bacaBackup(b);
  assert.equal(hasil.pekerja[0].nama, "Andi");
  assert.equal(hasil.pengaturan.nominalUM, 15000);
  assert.deepEqual(hasil.riwayat, []);
  const lama = bacaBackup([{ nama: "Budi" }]);
  assert.equal(lama.pekerja.length, 1);
  assert.equal(lama.pengaturan, null);
  assert.equal(bacaBackup({ foo: 1 }).pekerja.length, 0);
  assert.equal(hasil.valid, true);
  assert.equal(lama.valid, true);
  assert.equal(bacaBackup({ foo: 1 }).valid, false);
  assert.equal(bacaBackup([]).valid, false);
  // Master kosong tapi ada pengaturan & riwayat: tetap bisa di-restore.
  const tanpaMaster = bacaBackup(JSON.parse(JSON.stringify(buatBackup({ pekerja: [], pengaturan: P, riwayat: [] }))));
  assert.equal(tanpaMaster.valid, true);
});

test("Berita Acara: alasan & tanggal pembuatan", () => {
  const html = buildSingleHtml("Andi", "BESI", [
    { tanggal: "05-12-2026", absen: "Pulang", alasan: "HP <mati>" },
  ], P, { tanggalBA: new Date(2026, 11, 17) });
  assert.match(html, /HP &lt;mati&gt;/);
  assert.match(html, /Pada hari ini, <b>Kamis<\/b> Tanggal <b>17 Desember 2026<\/b>/);
  const kosong = buildSingleHtml("Andi", "BESI", [], P);
  assert.match(kosong, /Pada hari ini, \.{5,}/);
});

test("Slip gaji: rincian dan total", () => {
  const { html, periodeText } = buildSlipSemuaHtml(tgl, [andi], db, P);
  assert.equal(periodeText, "05-12-2026 s.d. 08-12-2026");
  assert.match(html, /SLIP GAJI HARIAN/);
  assert.match(html, /Rp 665\.000/);
  assert.match(html, /Enam Ratus Enam Puluh Lima Ribu Rupiah/);
});

test("Excel: kolom Minggu diberi warna, sel diedit diberi komentar", () => {
  const { wb } = buildWorkbook(tgl, [andi], db, P);
  const ws = wb.getWorksheet(SHEET_ABSEN);
  // kolom: 4/5 = 05-12, 6/7 = 06-12 (Minggu), 8/9 = 07-12 (diedit)
  assert.equal(ws.getRow(4).getCell(6).fill?.fgColor?.argb, "FFD9D9D9");
  const dataRow = ws.getRow(6);
  assert.equal(dataRow.getCell(9).fill?.fgColor?.argb, "FFE9D5FF");
  assert.match(String(dataRow.getCell(9).note), /Nilai dari PDF: L = 2/);
  assert.equal(dataRow.getCell(4).fill, undefined);
  // hanya L yang diubah: sel H tanggal yang sama tidak ditandai
  assert.equal(dataRow.getCell(8).note, undefined);
});
