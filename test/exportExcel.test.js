import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWorkbook } from "../src/utils/exportExcel.js";
import { DEFAULT_PENGATURAN } from "../src/utils/pengaturan.js";

const tanggalList = ["01-12-2026"];
const absen = (H, L) => ({ "01-12-2026": { H, L } });

test("sheet Rekap: pekerja tak terdaftar tidak memecah grup unit", () => {
  const pekerjaDB = [
    { nama: "Andi", unitKerja: "WORKSHOP", upahHarian: 100000, upahLembur: 10000, statusUM: true },
    { nama: "Citra", unitKerja: "workshop", upahHarian: 100000, upahLembur: 10000 },
  ];
  const rekapData = [
    { nama: "Citra", absen: absen(1, 0), tglBermasalah: [] },
    { nama: "Budi", absen: absen(1, 0), tglBermasalah: [] }, // tidak terdaftar
    { nama: "Andi", absen: absen(1, 7), tglBermasalah: [] },
  ];
  const { wb } = buildWorkbook(tanggalList, rekapData, pekerjaDB, DEFAULT_PENGATURAN);
  const ws = wb.getWorksheet("Rekap");

  const grup = [];
  const nama = [];
  let selesai = false;
  ws.eachRow((row) => {
    const a = row.getCell(1).value;
    if (a === "JUMLAH") selesai = true;
    if (selesai) return;
    const b = row.getCell(2).value;
    if (a === "" && b && typeof b === "string" && !b.includes(",")) grup.push(b);
    if (typeof a === "number") nama.push(b);
  });
  assert.deepEqual(grup, ["WORKSHOP"]);
  assert.deepEqual(nama, ["Andi", "Budi", "Citra"]);

  // Andi: 100.000 + 7 x 10.000 + 2 UM x 15.000 = 200.000
  let andiTotal;
  ws.eachRow((row) => {
    if (row.getCell(2).value === "Andi") andiTotal = row.getCell(10).value;
  });
  assert.equal(andiTotal, 200000);
});

test("Preview Rekap Upah (rekapPerUnit) sama persis dengan sheet Rekap", async () => {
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

  const { wb } = buildWorkbook(tanggalList, rekapData, pekerjaDB, DEFAULT_PENGATURAN);
  let jumlahExcel;
  const subtotalExcel = [];
  wb.getWorksheet("Rekap").eachRow((row) => {
    const a = row.getCell(1).value;
    const j = row.getCell(10).value;
    if (a === "JUMLAH") jumlahExcel = j;
    else if (a === "" && typeof j === "number") subtotalExcel.push(j);
  });
  assert.equal(jumlahExcel, preview.total);
  assert.deepEqual(subtotalExcel, preview.grup.map((g) => g.subtotal));
});
