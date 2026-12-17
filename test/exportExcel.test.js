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
