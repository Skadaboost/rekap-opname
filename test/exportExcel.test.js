import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildWorkbook,
  periodePanjang,
  SHEET_ABSEN,
  SHEET_REKAP,
} from "../src/utils/exportExcel.js";
import { DEFAULT_PENGATURAN } from "../src/utils/pengaturan.js";

const tanggalList = ["01-12-2026"];
const absen = (H, L) => ({ "01-12-2026": { H, L } });
const nilai = (cell) => (cell.value && typeof cell.value === "object" && "result" in cell.value ? cell.value.result : cell.value);
const tglCetak = { tanggalCetak: new Date(2026, 11, 17) };

// Baca sheet Rekap: grup (kolom B baris tanpa nomor), baris pekerja, subtotal, JUMLAH.
const bacaRekap = (ws) => {
  const hasil = { grup: [], nama: [], subtotal: [], jumlah: undefined, baris: {} };
  let selesai = false;
  ws.eachRow((row, r) => {
    if (r < 12 || selesai) return;
    const a = nilai(row.getCell(1));
    const b = row.getCell(2).value;
    const l = nilai(row.getCell(12));
    if (a === "JUMLAH") {
      hasil.jumlah = l;
      selesai = true;
    } else if (typeof a === "number") {
      hasil.nama.push(b);
      hasil.baris[b] = row;
    } else if (b) hasil.grup.push(b);
    else if (typeof l === "number") hasil.subtotal.push(l);
  });
  return hasil;
};

test("periode ditulis panjang seperti format acuan", () => {
  assert.equal(periodePanjang(["10-09-2026", "23-09-2026"]), "10 s.d. 23 September 2026");
  assert.equal(periodePanjang(["28-11-2026", "11-12-2026"]), "28 November s.d. 11 Desember 2026");
  assert.equal(periodePanjang(["29-12-2026", "02-01-2027"]), "29 Desember 2026 s.d. 2 Januari 2027");
});

test("sheet Rekap HK WS: pekerja tak terdaftar tidak memecah grup unit", () => {
  const pekerjaDB = [
    { nama: "Andi", unitKerja: "WORKSHOP", upahHarian: 100000, upahLembur: 10000, statusUM: true },
    { nama: "Citra", unitKerja: "workshop", upahHarian: 100000, upahLembur: 10000 },
  ];
  const rekapData = [
    { nama: "Citra", absen: absen(1, 0), tglBermasalah: [] },
    { nama: "Budi", absen: absen(1, 0), tglBermasalah: [] }, // tidak terdaftar
    { nama: "Andi", absen: absen(1, 7), tglBermasalah: [] },
  ];
  const { wb } = buildWorkbook(tanggalList, rekapData, pekerjaDB, DEFAULT_PENGATURAN, tglCetak);
  const r = bacaRekap(wb.getWorksheet(SHEET_REKAP));
  assert.deepEqual(r.grup, ["WORKSHOP"]);
  assert.deepEqual(r.nama, ["Andi", "Budi", "Citra"]);

  // Andi: 100.000 + 7 x 10.000 + 2 UM x 15.000 = 200.000
  const andi = r.baris.Andi;
  assert.equal(nilai(andi.getCell(12)), 200000);
  assert.match(andi.getCell(12).value.formula, /^\+\(F\d+\*G\d+\)\+\(H\d+\*I\d+\)\+\(J\d+\*K\d+\)$/);
  // Jumlah hari, lembur, dan UM diambil dari sheet Absen dengan rumus.
  assert.match(andi.getCell(6).value.formula, /^'Absen HK WS'!\w+\d+$/);
  assert.equal(nilai(andi.getCell(10)), 2);
});

test("Preview Rekap Upah (rekapPerUnit) sama persis dengan sheet Rekap HK WS", async () => {
  const { rekapPerUnit } = await import("../src/utils/gaji.js");
  const pekerjaDB = [
    { nama: "Andi", unitKerja: "BESI", upahHarian: 120000, upahLembur: 15000, statusUM: true },
    { nama: "Citra", unitKerja: "WORKSHOP", upahHarian: 100000, upahLembur: 10000 },
  ];
  const rekapData = [
    { nama: "Citra", absen: absen(1, 2), tglBermasalah: [] },
    { nama: "Budi", absen: absen(1, 0), tglBermasalah: [] },
    { nama: "Andi", absen: absen(1, 7), tglBermasalah: [] },
  ];
  const preview = rekapPerUnit(rekapData, pekerjaDB, tanggalList, DEFAULT_PENGATURAN);
  assert.deepEqual(preview.grup.map((g) => [g.unit, g.baris.map((b) => b.pekerja.nama), g.subtotal]), [
    ["BESI", ["Andi"], 120000 + 7 * 15000 + 2 * 15000],
    ["WORKSHOP", ["Budi", "Citra"], 0 + 100000 + 2 * 10000],
  ]);

  const { wb } = buildWorkbook(tanggalList, rekapData, pekerjaDB, DEFAULT_PENGATURAN, tglCetak);
  const r = bacaRekap(wb.getWorksheet(SHEET_REKAP));
  assert.equal(r.jumlah, preview.total);
  assert.deepEqual(r.subtotal, preview.grup.map((g) => g.subtotal));
});

test("sheet Absen HK WS: tabel per unit, header tanggal asli, rumus total", () => {
  const pekerjaDB = [
    { nama: "Andi", unitKerja: "BESI", upahHarian: 120000, upahLembur: 15000, statusUM: true, bank: "BNI", rekening: "0723", atasNama: "Andi" },
    { nama: "Citra", unitKerja: "WORKSHOP", jabatan: "Checker", upahHarian: 100000, upahLembur: 10000 },
  ];
  const rekapData = [
    { nama: "Andi", absen: absen(1, 7), tglBermasalah: [] },
    { nama: "Citra", absen: absen(1, 2), tglBermasalah: [] },
  ];
  const { wb } = buildWorkbook(tanggalList, rekapData, pekerjaDB, DEFAULT_PENGATURAN, tglCetak);
  const ws = wb.getWorksheet(SHEET_ABSEN);
  assert.equal(ws.getCell("A1").value, "REKAP ABSENSI TENAGA KERJA HARIAN WORKSHOP SUKAMAJU");
  assert.equal(ws.getCell("A3").value, "Periode : 1 s.d. 1 Desember 2026");
  // Header tanggal berupa tanggal Excel asli
  assert.ok(ws.getCell("D4").value instanceof Date);
  assert.equal(ws.getCell("D4").numFmt, "d-mmm");
  // 1 tanggal → F/G = Total Hari/Lembur, H = Uang Makan, tanpa kolom upah/rekening.
  assert.equal(ws.getCell("F4").value, "Total");
  assert.equal(ws.getCell("F5").value, "Hari");
  assert.equal(ws.getCell("G5").value, "Lembur");
  assert.equal(ws.getCell("H4").value, "UANG\nMAKAN");
  assert.equal(ws.columnCount, 8);

  const andi = ws.getRow(6);
  assert.equal(andi.getCell(2).value, "Andi");
  assert.equal(andi.getCell("F").value.formula, "SUM(D6)");
  assert.equal(andi.getCell("G").value.formula, "SUM(E6)");
  assert.equal(nilai(andi.getCell("G")), 7);
  assert.equal(andi.getCell("H").value, 2);
  andi.eachCell((c) => assert.notEqual(c.value, 120000));

  // Unit kedua mendapat tabel sendiri (Periode + header diulang).
  let periodeKe2 = 0;
  ws.eachRow((row) => {
    if (String(row.getCell(1).value).startsWith("Periode")) periodeKe2++;
  });
  assert.equal(periodeKe2, 2);

  // Rekap merujuk baris Andi di sheet Absen.
  const r = bacaRekap(wb.getWorksheet(SHEET_REKAP));
  assert.equal(r.baris.Andi.getCell(6).value.formula, "'Absen HK WS'!F6");
  assert.equal(r.baris.Andi.getCell(8).value.formula, "'Absen HK WS'!G6");
  assert.equal(r.baris.Andi.getCell(10).value.formula, "'Absen HK WS'!H6");
  assert.equal(wb.getWorksheet(SHEET_REKAP).getCell("A6").value, "REKAP UPAH TENAGA HARIAN");

  // Kolom "Unit Kerja": jabatan jika diisi, selain itu unit.
  assert.equal(andi.getCell(3).value, "BESI");
  assert.equal(r.baris.Andi.getCell(5).value, "BESI");
  assert.equal(r.baris.Citra.getCell(5).value, "Checker");
  // Pengelompokan tetap per unit.
  assert.deepEqual(r.grup, ["BESI", "WORKSHOP"]);
});

test("tanda tangan: 4 penandatangan, Kepala Workshop bisa dikosongkan", () => {
  const cari = (ws, teks) => {
    let ada = false;
    ws.eachRow((row) => row.eachCell((c) => { if (c.value === teks) ada = true; }));
    return ada;
  };
  const data = [{ nama: "Andi", absen: absen(1, 0), tglBermasalah: [] }];
  const { wb } = buildWorkbook(tanggalList, data, [], DEFAULT_PENGATURAN, tglCetak);
  const ws = wb.getWorksheet(SHEET_REKAP);
  assert.ok(cari(ws, "Bogor, 17 Desember 2026"));
  for (const nama of ["Hadid I", "Roby Supriyatna", "Fajar S", "Budi Pranoto"]) assert.ok(cari(ws, nama), nama);

  const tanpaKepala = { ...DEFAULT_PENGATURAN, ttdKepalaNama: "", ttdKepalaJabatan: "" };
  const ws2 = buildWorkbook(tanggalList, data, [], tanpaKepala, tglCetak).wb.getWorksheet(SHEET_REKAP);
  assert.ok(!cari(ws2, "Fajar S"));
  assert.ok(!cari(ws2, "Kepala Workshop,"));
});
