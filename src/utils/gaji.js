// Perhitungan gaji per pekerja (dipakai Excel, slip gaji, dan riwayat).
import { hitungTotal } from "./rekap.js";
import { findPekerja, getUnitKerja } from "./pekerja.js";

export const hitungGaji = (pekerja, pekerjaDB, tanggalList, pengaturan) => {
  const db = findPekerja(pekerjaDB, pekerja.nama);
  const total = hitungTotal(pekerja, tanggalList, Boolean(db?.statusUM));
  const upahHarian = Number(db?.upahHarian) || 0;
  const upahLembur = Number(db?.upahLembur) || 0;
  const nominalUM = Number(pengaturan.nominalUM) || 0;
  const subHarian = total.H * upahHarian;
  const subLembur = total.L * upahLembur;
  const subUM = total.UM * nominalUM;
  return {
    nama: pekerja.nama,
    db: db || {},
    terdaftar: Boolean(db),
    unit: getUnitKerja(db, pengaturan.unitDefault),
    // Ditulis di kolom "Unit Kerja" Excel; kosong = pakai unit.
    jabatan: String(db?.jabatan || "").trim(),
    ...total,
    upahHarian,
    upahLembur,
    nominalUM,
    subHarian,
    subLembur,
    subUM,
    jumlah: subHarian + subLembur + subUM,
  };
};

// Semua pekerja, urut unit kerja lalu nama.
export const hitungGajiSemua = (rekapData, pekerjaDB, tanggalList, pengaturan) =>
  rekapData
    .map((p) => ({ pekerja: p, gaji: hitungGaji(p, pekerjaDB, tanggalList, pengaturan) }))
    .sort(
      (a, b) =>
        a.gaji.unit.localeCompare(b.gaji.unit) ||
        a.pekerja.nama.toLowerCase().localeCompare(b.pekerja.nama.toLowerCase()),
    );

export const formatRupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");

// Rekap upah dikelompokkan per unit kerja (sama persis dengan sheet "Rekap" Excel).
// -> { grup: [{ unit, baris: [{ no, pekerja, gaji }], subtotal }], total }
export const rekapPerUnit = (rekapData, pekerjaDB, tanggalList, pengaturan) => {
  const grup = [];
  hitungGajiSemua(rekapData, pekerjaDB, tanggalList, pengaturan).forEach((item) => {
    let g = grup[grup.length - 1];
    if (!g || g.unit !== item.gaji.unit) {
      g = { unit: item.gaji.unit, baris: [], subtotal: 0 };
      grup.push(g);
    }
    g.baris.push({ no: g.baris.length + 1, ...item });
    g.subtotal += item.gaji.jumlah;
  });
  return { grup, total: grup.reduce((n, g) => n + g.subtotal, 0) };
};
