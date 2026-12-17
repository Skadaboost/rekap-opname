import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cekHarianLepas,
  cekKepatuhan,
  cekPekerja,
  hariPerBulan,
  pengaliHariKerja,
  pengaliHariLibur,
  upahSejam,
} from "../src/utils/kepatuhan.js";
import { DEFAULT_PENGATURAN as P, normalizePengaturan } from "../src/utils/pengaturan.js";
import { buatEntriRiwayat } from "../src/utils/riwayat.js";
import { hitungGaji } from "../src/utils/gaji.js";

const db = { nama: "Andi", upahHarian: 125000, upahLembur: 15500, statusUM: true };

test("rumus dasar: upah sejam dan pengali", () => {
  assert.equal(Math.round(upahSejam(125000, 6)), Math.round((125000 * 25) / 173)); // 18.064
  assert.equal(Math.round(upahSejam(125000, 5)), Math.round((125000 * 21) / 173));
  assert.equal(pengaliHariKerja(1), 1.5);
  assert.equal(pengaliHariKerja(3), 1.5 + 2 + 2);
  assert.equal(pengaliHariKerja(0.5), 0.75);
  // 6 hari kerja: jam 1-7 2x, jam 8 3x, jam 9+ 4x
  assert.equal(pengaliHariLibur(7, 6), 14);
  assert.equal(pengaliHariLibur(9, 6), 14 + 3 + 4);
  // 5 hari kerja: jam 1-8 2x, jam 9 3x
  assert.equal(pengaliHariLibur(9, 5), 16 + 3);
});

test("pengaturan: hari kerja hanya 5 atau 6, UMK default 0", () => {
  assert.equal(P.hariKerjaSeminggu, 6);
  assert.equal(P.umk, 0);
  assert.equal(normalizePengaturan({ hariKerjaSeminggu: 7 }).hariKerjaSeminggu, 6);
  assert.equal(normalizePengaturan({ hariKerjaSeminggu: "5", umk: "4900000" }).umk, 4900000);
});

test("lembur hari kerja: batas 4 jam/hari, 18 jam/minggu, dan selisih upah", () => {
  // Senin 07-12-2026 s.d. Sabtu 12-12-2026, lembur 5 jam tiap hari = 30 jam/minggu
  const tgl = ["07-12-2026", "08-12-2026", "09-12-2026", "10-12-2026", "11-12-2026", "12-12-2026"];
  const absen = Object.fromEntries(tgl.map((t) => [t, { H: 1, L: 5 }]));
  const hasil = cekPekerja({ nama: "Andi", absen }, tgl, db, P);
  assert.equal(hasil.hariLebih.length, 6);
  assert.deepEqual(hasil.mingguLebih, [{ senin: "07-12-2026", jam: 30 }]);
  assert.equal(hasil.dibayar, 30 * 15500);
  const sejam = (125000 * 25) / 173;
  assert.equal(hasil.minimal, Math.round(6 * (1.5 + 4 * 2) * sejam));
  assert.equal(hasil.selisih, hasil.minimal - hasil.dibayar);
  assert.equal(hasil.hariWajibMakan.length, 6);
});

test("kerja hari Minggu dihitung seluruhnya sebagai lembur hari istirahat", () => {
  const tgl = ["13-12-2026"]; // Minggu
  const hasil = cekPekerja({ nama: "Andi", absen: { "13-12-2026": { H: 1, L: 2 } } }, tgl, db, P);
  assert.deepEqual(hasil.hariIstirahatKerja, ["13-12-2026"]);
  assert.equal(hasil.hariLebih.length, 0); // batas 4 jam tidak berlaku di hari istirahat
  assert.equal(hasil.dibayar, 125000 + 2 * 15500);
  assert.equal(hasil.minimal, Math.round(pengaliHariLibur(9, 6) * ((125000 * 25) / 173)));
});

test("tarif lembur yang cukup tinggi dinyatakan sesuai", () => {
  const hasil = cekPekerja(
    { nama: "Andi", absen: { "07-12-2026": { H: 1, L: 2 } } },
    ["07-12-2026"],
    { ...db, upahLembur: 40000 },
    P,
  );
  assert.equal(hasil.selisih, 0);
});

test("UMK: upah harian x 25 di bawah UMK ditandai", () => {
  const pengaturan = { ...P, umk: 4900000 };
  const hasil = cekPekerja({ nama: "Andi", absen: {} }, [], db, pengaturan);
  assert.equal(hasil.upahBulan, 3125000);
  assert.equal(hasil.diBawahUMK, true);
  assert.equal(cekPekerja({ nama: "Andi", absen: {} }, [], db, P).diBawahUMK, false); // UMK 0 = tidak dicek
});

const bulanPenuh = (bulan, tahun, jumlah) => {
  const tgl = [];
  for (let d = 1; d <= jumlah; d++) tgl.push(`${String(d).padStart(2, "0")}-${bulan}-${tahun}`);
  return tgl;
};

test("harian lepas: >= 21 hari selama 3 bulan berturut-turut = berisiko", () => {
  const riwayat = [];
  [["10", 22], ["11", 21], ["12", 23]].forEach(([b, n]) => {
    const tgl = bulanPenuh(b, "2026", n);
    const rekap = [{ nama: "Andi", absen: Object.fromEntries(tgl.map((t) => [t, { H: 1, L: 0 }])), tglBermasalah: [] }];
    riwayat.unshift(buatEntriRiwayat(tgl, rekap, [db], P));
  });
  const perBulan = hariPerBulan(riwayat, [], []);
  const hasil = cekHarianLepas(perBulan.get("andi"));
  assert.equal(hasil.status, "berisiko");
  assert.equal(hasil.berturutMaks, 3);

  // ada bulan di bawah 21 di tengah -> tidak berturut-turut
  const putus = cekHarianLepas(
    new Map([
      ["2026-10", new Set(bulanPenuh("10", "2026", 22))],
      ["2026-11", new Set(bulanPenuh("11", "2026", 15))],
      ["2026-12", new Set(bulanPenuh("12", "2026", 22))],
    ]),
  );
  assert.equal(putus.status, "perhatian");
});

test("rekap aktif menggantikan riwayat untuk tanggal yang sama", () => {
  const tgl = ["01-12-2026", "02-12-2026"];
  const lama = [{ nama: "Andi", absen: { "01-12-2026": { H: 1 }, "02-12-2026": { H: 1 } }, tglBermasalah: [] }];
  const riwayat = [buatEntriRiwayat(tgl, lama, [db], P)];
  const baru = [{ nama: "Andi", absen: { "01-12-2026": { H: 1 }, "02-12-2026": { H: 0 } }, tglBermasalah: [] }];
  assert.equal(hariPerBulan(riwayat, baru, tgl).get("andi").get("2026-12").size, 1);
});

test("cek peraturan tidak mengubah perhitungan upah perusahaan", () => {
  const tgl = ["07-12-2026", "13-12-2026"];
  const rekap = [{ nama: "Andi", absen: { "07-12-2026": { H: 1, L: 6 }, "13-12-2026": { H: 1, L: 2 } }, tglBermasalah: [] }];
  const sebelum = JSON.stringify(hitungGaji(rekap[0], [db], tgl, P));
  const hasil = cekKepatuhan({ rekapData: rekap, tanggalList: tgl, pekerjaDB: [db], pengaturan: { ...P, umk: 4900000 }, riwayat: [] });
  assert.ok(hasil.jumlahCatatan > 0);
  assert.equal(JSON.stringify(hitungGaji(rekap[0], [db], tgl, { ...P, umk: 4900000, hariKerjaSeminggu: 5 })), sebelum);
});

test("penghitung dengan cache hanya menghitung ulang pekerja yang berubah", async () => {
  const { buatPenghitungKepatuhan } = await import("../src/utils/kepatuhan.js");
  const tgl = ["07-12-2026", "08-12-2026"];
  const a = { nama: "Andi", absen: { "07-12-2026": { H: 1, L: 2 } }, tglBermasalah: [] };
  const b = { nama: "Budi", absen: { "07-12-2026": { H: 1, L: 5 } }, tglBermasalah: [] };
  const dbs = [db, { ...db, nama: "Budi" }];
  const hitung = buatPenghitungKepatuhan();
  const riwayat = []; // di aplikasi, objek Riwayat tetap sama selama tidak berubah
  const h1 = hitung({ rekapData: [a, b], tanggalList: tgl, pekerjaDB: dbs, pengaturan: P, riwayat });
  const b2 = { ...b, absen: { "07-12-2026": { H: 1, L: 3 } } };
  const h2 = hitung({ rekapData: [a, b2], tanggalList: tgl, pekerjaDB: dbs, pengaturan: P, riwayat });
  assert.equal(h2.pekerja[0], h1.pekerja[0]); // Andi tidak dihitung ulang
  assert.equal(h1.pekerja[1].hariLebih.length, 1);
  assert.equal(h2.pekerja[1].hariLebih.length, 0);
  assert.deepEqual(h2, cekKepatuhan({ rekapData: [a, b2], tanggalList: tgl, pekerjaDB: dbs, pengaturan: P, riwayat: [] }));
});
