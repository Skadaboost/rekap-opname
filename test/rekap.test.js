import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyEdit,
  buildRekap,
  extractEvents,
  hitungLembur,
  hitungTotal,
  hitungUM,
  keteranganAbsen,
  STATUS,
  tentukanMasukPulang,
} from "../src/utils/rekap.js";

test("extractEvents: format tanggal terpisah dan utuh", () => {
  const tokens = [
    "Laporan", "01-12-", "2026", "Andi", "07:30", "17:10",
    "02-12-2026", "Budi", "07:00", "Hal 1",
  ];
  assert.deepEqual(extractEvents(tokens), [
    {
      tanggal: "01-12-2026",
      nama: "Andi",
      jam: ["07:30", "17:10"],
      jamMasuk: "07:30",
      jamPulang: "17:10",
    },
    { tanggal: "02-12-2026", nama: "Budi", jam: ["07:00"] },
  ]);
});

test("tentukanMasukPulang: scan tunggal pagi = masuk, sore = pulang", () => {
  assert.deepEqual(tentukanMasukPulang(["07:10"]), { jamMasuk: "07:10", jamPulang: "" });
  assert.deepEqual(tentukanMasukPulang(["17:10"]), { jamMasuk: "", jamPulang: "17:10" });
  assert.deepEqual(tentukanMasukPulang(["07:10", "07:10"]), { jamMasuk: "07:10", jamPulang: "" });
  assert.deepEqual(tentukanMasukPulang(["07:10", "12:00", "18:00"]), { jamMasuk: "07:10", jamPulang: "18:00" });
});

test("hitungLembur: tabel shift pagi tidak berubah", () => {
  const kasus = [
    ["16:30", 0], ["16:55", 1], ["17:00", 1], ["18:10", 2], ["19:50", 2],
    ["20:00", 3], ["23:30", 6], ["23:55", 7], ["00:30", 7], ["01:10", 7],
    ["02:00", 8], ["05:00", 11], ["06:10", 12],
  ];
  for (const [pulang, L] of kasus) {
    assert.equal(hitungLembur("07:30", pulang).L, L, `pulang ${pulang}`);
  }
});

test("hitungLembur: shift malam tidak ditebak, ditandai perlu cek", () => {
  assert.deepEqual(hitungLembur("20:00", "05:00"), { L: 0, perluCek: true });
  assert.deepEqual(hitungLembur("", "18:00"), { L: 2, perluCek: false });
  assert.deepEqual(hitungLembur("07:00", ""), { L: 0, perluCek: false });
});

test("hitungUM: tingkatan dan hak UM", () => {
  assert.equal(hitungUM(3, true), 0);
  assert.equal(hitungUM(4, true), 1);
  assert.equal(hitungUM(7, true), 2);
  assert.equal(hitungUM(12, true), 3);
  assert.equal(hitungUM(12, false), 0);
});

test("buildRekap: rentang tanggal, gabung baris ganda, status bermasalah", () => {
  const tokens = [
    "01-12-", "2026", "Andi", "07:30",
    "01-12-", "2026", "andi ", "21:10", // baris kedua hari yang sama
    "03-12-", "2026", "Andi", "17:20",  // hanya scan pulang
    "03-12-", "2026", "Budi", "07:00",  // hanya scan masuk
    "02-12-", "2026", "Citra", "20:00", "04:00", // shift malam
  ];
  const { tanggalList, rekapData } = buildRekap(tokens);
  assert.deepEqual(tanggalList, ["01-12-2026", "02-12-2026", "03-12-2026"]);
  assert.equal(rekapData.length, 3);

  const andi = rekapData.find((p) => p.nama === "Andi");
  assert.deepEqual(andi.absen["01-12-2026"], {
    H: 1, L: 4, jamMasuk: "07:30", jamPulang: "21:10", status: STATUS.LENGKAP,
  });
  assert.equal(andi.absen["02-12-2026"].H, 0);
  assert.equal(andi.absen["03-12-2026"].status, STATUS.TANPA_MASUK);
  assert.deepEqual(andi.tglBermasalah, ["03-12-2026"]);

  const budi = rekapData.find((p) => p.nama === "Budi");
  assert.deepEqual(budi.tglBermasalah, ["03-12-2026"]);
  assert.equal(keteranganAbsen(budi.absen["03-12-2026"].status), "Pulang");

  const citra = rekapData.find((p) => p.nama === "Citra");
  assert.equal(citra.absen["02-12-2026"].status, STATUS.SHIFT_MALAM);
  assert.deepEqual(citra.tglBermasalah, []);
});

test("applyEdit: tidak hadir mengosongkan lembur, edit tidak menandai bermasalah", () => {
  const p = {
    nama: "Andi",
    tglBermasalah: [],
    absen: { "01-12-2026": { H: 1, L: 7 }, "02-12-2026": { H: 0, L: 0 } },
  };
  const a = applyEdit(p, "01-12-2026", "H", "0");
  assert.deepEqual(a.absen["01-12-2026"], { H: 0, L: 0, asli: { H: 1, L: 7 }, diedit: true });
  assert.deepEqual(a.tglBermasalah, []);

  const b = applyEdit(p, "02-12-2026", "L", "3");
  assert.deepEqual(b.absen["02-12-2026"], { H: 1, L: 3, asli: { H: 0, L: 0 }, diedit: true });

  // dikembalikan ke nilai PDF -> tidak lagi ditandai diedit
  const kembali = applyEdit(applyEdit(a, "01-12-2026", "H", "1"), "01-12-2026", "L", "7");
  assert.equal(kembali.absen["01-12-2026"].diedit, false);

  const c = applyEdit(p, "01-12-2026", "H", "-5");
  assert.equal(c.absen["01-12-2026"].H, 0);
  const d = applyEdit(p, "01-12-2026", "H", "3");
  assert.equal(d.absen["01-12-2026"].H, 1);
});

test("hitungTotal: UM mengikuti hak UM terbaru", () => {
  const p = { absen: { a: { H: 1, L: 7 }, b: { H: 1, L: 4 } } };
  assert.deepEqual(hitungTotal(p, ["a", "b"], true), { H: 2, L: 11, UM: 3 });
  assert.deepEqual(hitungTotal(p, ["a", "b"], false), { H: 2, L: 11, UM: 0 });
});

test("format laporan asli: kolom '-' dibaca pasti, teks jam di List Pekerjaan diabaikan", () => {
  const baris = (tgl, nama, masuk, pulang, kerja) => [
    tgl, "2026", nama, "Pekerja Harian", "Normal", masuk, pulang, "Mandor A", kerja,
  ];
  const tokens = [
    "LAPORAN PRESENSI PEKERJA", "Dicetak: 17-12-2026 08:18", "Nama Mandor", ": -",
    "Tanggal", "Nama", "Jabatan", "Shift", "Masuk", "Pulang", "Supervisor", "List Pekerjaan",
    ...baris("01-12-", "Andi", "07:49", "-", "-"),
    ...baris("02-12-", "Andi", "07:30", "18:10", "Bongkar besi jam 10:00"),
    ...baris("03-12-", "Andi", "-", "11:30", "-"), // pulang pagi, tanpa scan masuk
    ...baris("04-12-", "Andi", "-", "-", "-"),
  ];
  const ev = extractEvents(tokens);
  assert.equal(ev.length, 4);
  assert.deepEqual(
    ev.map((e) => [e.jamMasuk, e.jamPulang]),
    [["07:49", ""], ["07:30", "18:10"], ["", "11:30"], [undefined, undefined]],
  );

  const andi = buildRekap(tokens).rekapData[0];
  assert.equal(andi.absen["01-12-2026"].status, STATUS.TANPA_PULANG);
  assert.equal(andi.absen["02-12-2026"].L, 2);
  assert.equal(andi.absen["02-12-2026"].jamPulang, "18:10");
  assert.equal(andi.absen["03-12-2026"].status, STATUS.TANPA_MASUK);
  assert.equal(andi.absen["04-12-2026"].status, STATUS.TANPA_SCAN);
  assert.equal(keteranganAbsen(STATUS.TANPA_SCAN), "Masuk & Pulang");
  assert.deepEqual(andi.tglBermasalah, ["01-12-2026", "03-12-2026", "04-12-2026"]);
});
