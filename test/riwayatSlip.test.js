import { test } from "node:test";
import assert from "node:assert/strict";
import { buatEntriRiwayat, gajiDariRiwayat, periodeTeksRiwayat } from "../src/utils/riwayat.js";
import { gabungSlipHtml } from "../src/utils/exportSlip.js";
import { DEFAULT_PENGATURAN as P } from "../src/utils/pengaturan.js";

const tgl = ["01-12-2026", "02-12-2026"];
const rekap = [
  {
    nama: "Andi",
    absen: { "01-12-2026": { H: 1, L: 7 }, "02-12-2026": { H: 1, L: 0 } },
    tglBermasalah: [],
  },
];
const db = [
  { nama: "Andi", unitKerja: "ALAT", upahHarian: 110000, upahLembur: 22000, statusUM: true, bank: "BRI", rekening: "4801", atasNama: "Andi S" },
];

test("slip dari riwayat memakai tarif saat export, bukan Master terbaru", () => {
  const entri = buatEntriRiwayat(tgl, rekap, db, P);
  // 2 hari x 110.000 + 7 jam x 22.000 + 2 porsi x 15.000
  assert.equal(entri.total, 220000 + 154000 + 30000);
  assert.equal(periodeTeksRiwayat(entri), "01-12-2026 s.d. 02-12-2026");

  const dbBaru = [{ ...db[0], upahHarian: 150000, rekening: "9999" }];
  const { daftar, dariMaster, selisih } = gajiDariRiwayat(entri, dbBaru, P);
  assert.deepEqual(dariMaster, []);
  assert.deepEqual(selisih, []);
  assert.equal(daftar[0].upahHarian, 110000);
  assert.equal(daftar[0].db.rekening, "4801");
  assert.equal(daftar[0].jumlah, entri.total);

  const html = gabungSlipHtml(daftar, periodeTeksRiwayat(entri), P);
  assert.match(html, /SLIP GAJI HARIAN/);
  assert.match(html, /Rp 404\.000/);
  assert.match(html, /BRI - 4801 a\/n Andi S/);
});

test("riwayat lama (tanpa tarif) memakai Master dan melaporkan selisih", () => {
  const lama = {
    id: "x",
    periode: "1–2 Des 2026",
    tanggalAwal: "01-12-2026",
    tanggalAkhir: "02-12-2026",
    pekerja: [{ nama: "Andi", unit: "ALAT", H: 2, L: 7, UM: 2, jumlah: 404000 }],
    total: 404000,
  };
  let hasil = gajiDariRiwayat(lama, db, P);
  assert.deepEqual(hasil.dariMaster, ["Andi"]);
  assert.deepEqual(hasil.selisih, []);
  assert.equal(hasil.daftar[0].db.bank, "BRI");

  hasil = gajiDariRiwayat(lama, [{ ...db[0], upahHarian: 120000 }], P);
  assert.deepEqual(hasil.selisih, ["Andi"]);
});
