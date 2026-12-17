import { test } from "node:test";
import assert from "node:assert/strict";
import {
  findPekerja,
  getUnitKerja,
  normalizeNama,
  sanitizePekerjaList,
} from "../src/utils/pekerja.js";
import { normalizePengaturan, DEFAULT_PENGATURAN } from "../src/utils/pengaturan.js";
import { convertTerbilang } from "../src/utils/terbilang.js";
import { escapeHtml, buildSingleHtml } from "../src/utils/exportDoc.js";

test("normalizeNama & findPekerja toleran spasi, kapital, titik", () => {
  assert.equal(normalizeNama("  Ahmad   S. Putra "), "ahmad s putra");
  const db = [{ nama: "Ahmad S Putra", unitKerja: "Besi" }];
  assert.equal(findPekerja(db, "AHMAD  S. PUTRA")?.unitKerja, "Besi");
  assert.equal(findPekerja(db, "Ahmad"), undefined);
});

test("getUnitKerja konsisten untuk yang terdaftar maupun tidak", () => {
  assert.equal(getUnitKerja({ unitKerja: " besi " }), "BESI");
  assert.equal(getUnitKerja(undefined, "Workshop"), "WORKSHOP");
});

test("sanitizePekerjaList menolak data rusak dan menormalkan tipe", () => {
  assert.equal(sanitizePekerjaList({ a: 1 }).data.length, 0);
  const { data, errors } = sanitizePekerjaList([
    { id: 1, nama: "A", upahHarian: "150000", statusUM: "true" },
    { id: 1, nama: "B" },
    { nama: "" },
    null,
  ]);
  assert.equal(data.length, 2);
  assert.equal(errors.length, 2);
  assert.equal(data[0].upahHarian, 150000);
  assert.equal(data[0].statusUM, true);
  assert.notEqual(data[0].id, data[1].id);
});

test("normalizePengaturan mengisi default dan menolak angka tidak valid", () => {
  const p = normalizePengaturan({ nominalUM: "20000", batasScanMasuk: "abc" });
  assert.equal(p.nominalUM, 20000);
  assert.equal(p.batasScanMasuk, DEFAULT_PENGATURAN.batasScanMasuk);
});

test("convertTerbilang", () => {
  assert.equal(convertTerbilang(0), "Nol Rupiah");
  assert.equal(convertTerbilang(1115000), "Satu Juta Seratus Lima Belas Ribu Rupiah");
  assert.equal(convertTerbilang(2500000000), "Dua Milyar Lima Ratus Juta Rupiah");
});

test("Berita Acara: nama di-escape dan memakai pengaturan", () => {
  assert.equal(escapeHtml(`A & <B>`), "A &amp; &lt;B&gt;");
  const html = buildSingleHtml("Andi & Co", "BESI", [
    { tanggal: "01-12-2026", absen: "Pulang" },
  ], { ...DEFAULT_PENGATURAN, ttdManajerNama: "Siti" });
  assert.match(html, /Andi &amp; Co/);
  assert.match(html, />Pulang</);
  assert.match(html, /Siti/);
  assert.match(html, /bertempat di Workshop Sukamaju/);
});
