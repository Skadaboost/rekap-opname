import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAmano, buildRekap, hitungHariKerja, hitungJamEfektif } from "../src/utils/rekap.js";
import { DEFAULT_PENGATURAN } from "../src/utils/pengaturan.js";

const P = DEFAULT_PENGATURAN; // toleransi 60 menit
const tanpaToleransi = { ...P, toleransiTerlambat: 0 };

test("contoh kasus laporan KP: penuh, setengah hari, kurang dari 4 jam", () => {
  assert.equal(hitungHariKerja("07:50", "16:00", P), 1);
  assert.equal(hitungHariKerja("07:45", "21:00", P), 1);
  assert.equal(hitungJamEfektif("07:55", "12:00", P), 240);
  assert.equal(hitungHariKerja("07:55", "12:00", P), 0.5);
  assert.equal(hitungJamEfektif("07:58", "11:00", P), 180);
  assert.equal(hitungHariKerja("07:58", "11:00", P), 0);
});

test("istirahat 12-13 tidak dihitung, pulang :55 dibulatkan", () => {
  assert.equal(hitungJamEfektif("08:00", "13:00", P), 240);
  assert.equal(hitungJamEfektif("08:00", "15:30", P), 390);
  assert.equal(hitungHariKerja("08:00", "15:30", P), 0.5);
  assert.equal(hitungHariKerja("08:00", "15:56", P), 1);
});

test("toleransi terlambat masuk", () => {
  assert.equal(hitungHariKerja("08:59", "16:00", P), 1);
  assert.equal(hitungHariKerja("09:00", "16:00", P), 1);
  assert.equal(hitungJamEfektif("09:21", "18:00", P), 339);
  assert.equal(hitungHariKerja("09:21", "18:00", P), 0.5);
  assert.equal(hitungHariKerja("08:14", "18:52", tanpaToleransi), 0.5);
  assert.equal(hitungHariKerja("13:00", "16:00", P), 0);
});

test("tidak dihitung otomatis: scan tidak lengkap, shift malam, lewat tengah malam", () => {
  assert.equal(hitungHariKerja("07:50", "", P), 1);
  assert.equal(hitungHariKerja("", "16:00", P), 1);
  assert.equal(hitungHariKerja("19:00", "03:00", P), 1);
  assert.equal(hitungHariKerja("07:40", "02:00", P), 1);
});

test("buildRekap memakai H otomatis dan kartu Amano ikut dihitung", () => {
  const tokens = [
    "07-09-", "2026", "Budi", "07:50", "16:00",
    "09-09-", "2026", "Budi", "07:55", "12:00",
    "11-09-", "2026", "Budi", "07:58", "11:00",
    "10-09-", "2026", "Budi", "07:50",
  ];
  const { rekapData } = buildRekap(tokens, P);
  const a = rekapData[0].absen;
  assert.equal(a["07-09-2026"].H, 1);
  assert.equal(a["09-09-2026"].H, 0.5);
  assert.equal(a["11-09-2026"].H, 0);
  assert.equal(a["10-09-2026"].H, 1);
  const dariKartu = applyAmano(rekapData[0], "10-09-2026", { pulang: "12:30" }, P);
  assert.equal(dariKartu.absen["10-09-2026"].H, 0.5);
  const dihapus = applyAmano(dariKartu, "10-09-2026", {}, P);
  assert.equal(dihapus.absen["10-09-2026"].H, 1);
});

test("Excel: sel H setengah hari diberi catatan, total ikut 0,5", async () => {
  const { buildWorkbook, SHEET_ABSEN } = await import("../src/utils/exportExcel.js");
  const tokens = [
    "07-09-", "2026", "Budi", "07:50", "16:00",
    "08-09-", "2026", "Budi", "07:55", "12:00",
  ];
  const { rekapData, tanggalList } = buildRekap(tokens, P);
  const db = [{ nama: "Budi", upahHarian: 100000, upahLembur: 10000, statusUM: false }];
  const { wb } = buildWorkbook(tanggalList, rekapData, db, P);
  const ws = wb.getWorksheet(SHEET_ABSEN);
  const catatan = [];
  ws.eachRow((row) =>
    row.eachCell((c) => {
      const teks = c.note && (typeof c.note === "string" ? c.note : c.note.texts?.map((t) => t.text).join(""));
      if (teks) catatan.push([c.value, teks]);
    }),
  );
  assert.deepEqual(catatan, [[0.5, "Setengah hari (jam efektif 4 sampai kurang dari 7 jam): masuk 07:55, pulang 12:00"]]);
});
