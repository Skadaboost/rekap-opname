import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STATUS,
  applyAmano,
  applyEdit,
  buildRekap,
  keteranganAbsen,
  parseJamKartu,
  statusAsal,
} from "../src/utils/rekap.js";
import { buildWorkbook, SHEET_ABSEN } from "../src/utils/exportExcel.js";
import { DEFAULT_PENGATURAN as P } from "../src/utils/pengaturan.js";

const baris = (tgl, nama, masuk, pulang) => [
  tgl, "2026", nama, "Pekerja Harian", "Normal", masuk, pulang, "Mandor", "-",
];
const tokens = [
  ...baris("03-12-", "Dahlan", "07:49", "-"),
  ...baris("04-12-", "Dahlan", "07:49", "18:34"),
  ...baris("10-12-", "Jepi", "08:50", "-"),
];
const rekap = () => buildRekap(tokens).rekapData;

test("parseJamKartu: format tulisan tangan", () => {
  assert.equal(parseJamKartu("18.00"), "18:00");
  assert.equal(parseJamKartu("1810"), "18:10");
  assert.equal(parseJamKartu("24.10"), "00:10");
  assert.equal(parseJamKartu(" "), "");
  assert.equal(parseJamKartu("18:75"), null);
});

test("kartu Amano melengkapi scan pulang: lembur dihitung, BA tetap dibuat", () => {
  const [dahlan] = rekap();
  const d = applyAmano(dahlan, "03-12-2026", { pulang: "18:00", catatan: "APK ERROR" }, P);
  const h = d.absen["03-12-2026"];
  assert.equal(h.status, STATUS.KARTU_AMANO);
  assert.deepEqual([h.H, h.L], [1, 2]);
  assert.equal(h.jamMasuk, "07:49"); // jam aplikasi tetap
  assert.deepEqual(h.amano, { jamMasuk: "", jamPulang: "18:00", catatan: "APK ERROR" });
  assert.deepEqual(d.tglBermasalah, ["03-12-2026"]);
  assert.equal(keteranganAbsen(statusAsal(h)), "Pulang");
  assert.equal(h.diedit, false);

  // Hapus isian kartu -> kembali ke hasil PDF
  const r = applyAmano(d, "03-12-2026", { masuk: "", pulang: "" }, P);
  assert.equal(r.absen["03-12-2026"].status, STATUS.TANPA_PULANG);
  assert.equal(r.absen["03-12-2026"].L, 0);
  assert.equal(r.absen["03-12-2026"].amano, undefined);
  assert.deepEqual(r.tglBermasalah, ["03-12-2026"]);
});

test("kartu: pulang 00.00 dihitung lewat tengah malam", () => {
  const jepi = rekap()[1];
  const j = applyAmano(jepi, "10-12-2026", { pulang: "00:00" }, P);
  assert.equal(j.absen["10-12-2026"].L, 7);
});

test("jam aplikasi diutamakan atas jam kartu", () => {
  const [dahlan] = rekap();
  const d = applyAmano(dahlan, "04-12-2026", { pulang: "16:00" }, P);
  assert.equal(d.absen["04-12-2026"].L, 2); // dari 18:34 aplikasi, bukan 16:00 kartu
});

test("hari tanpa data aplikasi diisi dari kartu dan masuk Berita Acara", () => {
  const [dahlan] = rekap();
  const d = applyAmano(dahlan, "05-12-2026", { masuk: "08:00", pulang: "16.10" }, P);
  assert.deepEqual([d.absen["05-12-2026"].H, d.absen["05-12-2026"].L], [1, 0]);
  assert.deepEqual(d.tglBermasalah, ["03-12-2026", "05-12-2026"]);
  assert.equal(keteranganAbsen(statusAsal(d.absen["05-12-2026"])), "Masuk & Pulang");
  const r = applyAmano(d, "05-12-2026", {}, P);
  assert.equal(r.absen["05-12-2026"].H, 0);
  assert.deepEqual(r.tglBermasalah, ["03-12-2026"]);
});

test("edit manual setelah kartu tetap ditandai terhadap nilai kartu", () => {
  const [dahlan] = rekap();
  const d = applyEdit(applyAmano(dahlan, "03-12-2026", { pulang: "18:00" }, P), "03-12-2026", "L", "3");
  assert.deepEqual(d.absen["03-12-2026"].asli, { H: 1, L: 2 });
  assert.equal(d.absen["03-12-2026"].diedit, true);
});

test("Excel: sel dari kartu Amano diberi warna dan komentar", () => {
  const data = rekap();
  data[0] = applyAmano(data[0], "03-12-2026", { pulang: "18:00", catatan: "APK ERROR" }, P);
  const { wb } = buildWorkbook(["03-12-2026", "04-12-2026"], data, [], P);
  const ws = wb.getWorksheet(SHEET_ABSEN);
  let row;
  ws.eachRow((r) => {
    if (r.getCell(2).value === "Dahlan") row = r;
  });
  assert.equal(row.getCell(5).fill?.fgColor?.argb, "FFCCFBF1");
  assert.match(String(row.getCell(5).note), /kartu Amano: masuk -, pulang 18:00 \(APK ERROR\)/);
  assert.equal(row.getCell(5).value, 2);
});
