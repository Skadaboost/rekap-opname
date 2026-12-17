import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buatEntriRiwayat,
  catatAlasanBARiwayat,
  dataExcelRiwayat,
  rincianHarianRiwayat,
} from "../src/utils/riwayat.js";
import { applyAmano, applyEdit, simpanAlasanBA, STATUS } from "../src/utils/rekap.js";
import { buildWorkbook } from "../src/utils/exportExcel.js";
import { DEFAULT_PENGATURAN as P } from "../src/utils/pengaturan.js";

const tgl = ["01-12-2026", "02-12-2026", "03-12-2026"];
const db = [{ nama: "Andi", unitKerja: "ALAT", upahHarian: 110000, upahLembur: 22000, statusUM: true }];

const rekapAwal = () => {
  let p = {
    nama: "Andi",
    absen: {
      "01-12-2026": { H: 1, L: 2, jamMasuk: "07:55", jamPulang: "18:05", status: STATUS.LENGKAP },
      "02-12-2026": { H: 1, L: 0, jamMasuk: "08:00", jamPulang: "", status: STATUS.TANPA_PULANG },
      "03-12-2026": { H: 0, L: 0, jamMasuk: "", jamPulang: "", status: "" },
    },
    tglBermasalah: ["02-12-2026"],
  };
  p = applyAmano(p, "02-12-2026", { masuk: "", pulang: "19.00", catatan: "APK ERROR" }, P);
  p = applyEdit(p, "01-12-2026", "L", 3);
  return [p];
};

test("riwayat menyimpan jam scan, status, kartu Amano, edit manual, dan alasan BA", () => {
  const rekap = simpanAlasanBA(rekapAwal(), [
    { nama: "Andi", tanggalItems: [{ tanggal: "02-12-2026", alasan: "HP rusak" }] },
  ]);
  const entri = buatEntriRiwayat(tgl, rekap, db, P);
  const { hari, lengkap } = rincianHarianRiwayat(entri, "Andi");
  assert.equal(lengkap, true);
  assert.equal(hari.length, 3);

  assert.equal(hari[0].jamMasuk, "07:55");
  assert.equal(hari[0].jamPulang, "18:05");
  assert.equal(hari[0].diedit, true);
  assert.deepEqual(hari[0].asli, { H: 1, L: 2 });

  assert.equal(hari[1].jamMasuk, "08:00");
  assert.equal(hari[1].statusPdf, STATUS.TANPA_PULANG);
  assert.equal(hari[1].amano.jamPulang, "19:00");
  assert.equal(hari[1].amano.catatan, "APK ERROR");
  assert.equal(hari[1].alasanBA, "HP rusak");
  assert.equal(hari[1].dibuatBA, true);

  assert.equal(hari[2].H, 0); // tidak ada data presensi
});

test("alasan BA tidak hilang bila kartu Amano diubah setelah BA dicetak", () => {
  let [p] = simpanAlasanBA(rekapAwal(), [
    { nama: "Andi", tanggalItems: [{ tanggal: "02-12-2026", alasan: "HP rusak" }] },
  ]);
  p = applyAmano(p, "02-12-2026", { masuk: "", pulang: "20.00", catatan: "APK ERROR" }, P);
  assert.equal(p.absen["02-12-2026"].alasanBA, "HP rusak");
});

test("BA yang dicetak setelah export langsung tercatat di riwayat", () => {
  const entri = buatEntriRiwayat(tgl, rekapAwal(), db, P);
  const lain = { ...entri, id: "lain" };
  const [hasil, tetap] = catatAlasanBARiwayat([entri, lain], entri.id, [
    { nama: "Andi", tanggalItems: [{ tanggal: "02-12-2026", alasan: "Lupa scan" }] },
  ]);
  assert.equal(hasil.pekerja[0].absen["02-12-2026"].alasanBA, "Lupa scan");
  assert.equal(tetap, lain);
  assert.equal(entri.pekerja[0].absen["02-12-2026"].alasanBA, undefined); // tidak mengubah aslinya
});

test("data tambahan tidak mengubah isi Excel dari riwayat", () => {
  const rekap = rekapAwal();
  const opsi = { tanggalCetak: new Date(2026, 11, 5) };
  const asli = buildWorkbook(tgl, rekap, db, P, opsi).wb;
  const data = dataExcelRiwayat(
    buatEntriRiwayat(tgl, simpanAlasanBA(rekap, [{ nama: "Andi", tanggalItems: [{ tanggal: "02-12-2026", alasan: "X" }] }]), db, P),
    P,
  );
  const ulang = buildWorkbook(data.tanggalList, data.rekapData, data.pekerjaDB, data.pengaturan, opsi).wb;
  asli.eachSheet((ws) => {
    const ws2 = ulang.getWorksheet(ws.name);
    ws.eachRow({ includeEmpty: true }, (row, r) =>
      row.eachCell({ includeEmpty: true }, (cell, c) => {
        const c2 = ws2.getRow(r).getCell(c);
        assert.deepEqual(c2.value, cell.value, `${ws.name}!${cell.address}`);
        assert.deepEqual(c2.note, cell.note, `${ws.name}!${cell.address} note`);
      }),
    );
  });
});

test("riwayat lama tanpa absen harian tidak punya rincian", () => {
  assert.equal(rincianHarianRiwayat({ pekerja: [{ nama: "Andi" }] }, "Andi"), null);
  const tanpaJam = { tanggalList: tgl, pekerja: [{ nama: "Andi", absen: { "01-12-2026": { H: 1, L: 2 } } }] };
  assert.equal(rincianHarianRiwayat(tanpaJam, "Andi").lengkap, false);
});
