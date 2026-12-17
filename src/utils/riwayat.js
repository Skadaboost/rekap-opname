// Riwayat rekap per periode (disimpan setiap kali export Excel).
import { hitungGajiSemua } from "./gaji.js";
import { findPekerja } from "./pekerja.js";
import { labelPeriode } from "./sesi.js";
import { terapkanAlasanBA } from "./rekap.js";

export const RIWAYAT_KEY = "riwayatRekap";
export const MAKS_RIWAYAT = 52;

// Absen harian versi ringkas: hanya hari yang ada isinya. Disimpan: H/L, jam
// scan aplikasi (PDF), status absen, tanda edit manual, kartu Amano, dan
// alasan Berita Acara.
const ringkasAbsen = (absen = {}, tanggalList) => {
  const hasil = {};
  tanggalList.forEach((tgl) => {
    const h = absen[tgl];
    if (!h || (!h.H && !h.L && !h.diedit && !h.amano && !h.status && !h.dibuatBA)) return;
    const r = { H: Number(h.H) || 0, L: Number(h.L) || 0 };
    if (h.jamMasuk) r.jamMasuk = h.jamMasuk;
    if (h.jamPulang) r.jamPulang = h.jamPulang;
    if (h.status) r.status = h.status;
    if (h.statusPdf !== undefined) r.statusPdf = h.statusPdf;
    if (h.diedit && h.asli) {
      r.diedit = true;
      r.asli = { H: h.asli.H, L: h.asli.L };
    }
    if (h.amano) r.amano = { ...h.amano };
    if (h.dibuatBA) r.dibuatBA = true;
    if (h.alasanBA) r.alasanBA = h.alasanBA;
    hasil[tgl] = r;
  });
  return hasil;
};

// Rincian harian satu pekerja di riwayat. null = riwayat lama (belum menyimpan
// absen harian). lengkap = jam scan & status ikut tersimpan.
export const rincianHarianRiwayat = (entri, nama) => {
  if (!Array.isArray(entri?.tanggalList)) return null;
  const p = entri.pekerja.find((x) => x.nama === nama);
  if (!p?.absen) return null;
  const hari = entri.tanggalList.map((tanggal) => ({ tanggal, ...(p.absen[tanggal] || { H: 0, L: 0 }) }));
  return { hari, lengkap: hari.some((h) => h.status !== undefined) };
};

// Catat alasan Berita Acara yang dicetak setelah periode masuk Riwayat.
export const catatAlasanBARiwayat = (list, id, items) =>
  list.map((r) =>
    r.id !== id
      ? r
      : {
          ...r,
          pekerja: r.pekerja.map((p) => {
            const it = items.find((x) => x.nama === p.nama);
            return it && p.absen ? { ...p, absen: terapkanAlasanBA(p.absen, it.tanggalItems) } : p;
          }),
        },
  );

export const buatEntriRiwayat = (tanggalList, rekapData, pekerjaDB, pengaturan, now = new Date()) => {
  const daftar = hitungGajiSemua(rekapData, pekerjaDB, tanggalList, pengaturan);
  return {
    id: `${tanggalList[0]}_${tanggalList[tanggalList.length - 1]}`,
    periode: labelPeriode(tanggalList),
    tanggalAwal: tanggalList[0],
    tanggalAkhir: tanggalList[tanggalList.length - 1],
    disimpan: now.toISOString(),
    // Daftar tanggal + absen harian disimpan agar file Excel periode ini
    // bisa dibuat ulang dari Riwayat.
    tanggalList: [...tanggalList],
    // Tarif & rekening disimpan apa adanya saat export, agar slip gaji
    // periode lama tetap sama walau Master Pekerja berubah.
    pekerja: daftar.map(({ pekerja, gaji }) => ({
      nama: gaji.nama,
      unit: gaji.unit,
      jabatan: gaji.jabatan || "",
      statusUM: Boolean(gaji.db.statusUM),
      H: gaji.H,
      L: gaji.L,
      UM: gaji.UM,
      upahHarian: gaji.upahHarian,
      upahLembur: gaji.upahLembur,
      nominalUM: gaji.nominalUM,
      bank: gaji.db.bank || "",
      rekening: gaji.db.rekening || "",
      atasNama: gaji.db.atasNama || "",
      jumlah: gaji.jumlah,
      absen: ringkasAbsen(pekerja.absen, tanggalList),
    })),
    total: daftar.reduce((n, { gaji }) => n + gaji.jumlah, 0),
  };
};

const urutPeriode = (a, b) => {
  const k = (t) => t.split("-").reverse().join("");
  return k(b.tanggalAkhir).localeCompare(k(a.tanggalAkhir));
};

// Periode yang sama ditimpa (export ulang = data terbaru).
export const upsertRiwayat = (list, entri) =>
  [entri, ...list.filter((r) => r.id !== entri.id)].sort(urutPeriode).slice(0, MAKS_RIWAYAT);

export const sanitizeRiwayat = (raw) =>
  Array.isArray(raw)
    ? raw
        .filter((r) => r && r.id && r.tanggalAkhir && Array.isArray(r.pekerja))
        .sort(urutPeriode)
    : [];

export const loadRiwayat = (storage = globalThis.localStorage) => {
  try {
    return sanitizeRiwayat(JSON.parse(storage?.getItem(RIWAYAT_KEY) || "[]"));
  } catch {
    return [];
  }
};

export const saveRiwayat = (list, storage = globalThis.localStorage) => {
  storage?.setItem(RIWAYAT_KEY, JSON.stringify(list));
};

// Tabel tren: baris = pekerja, kolom = periode (terlama -> terbaru).
export const trenLembur = (riwayat, jumlahPeriode = 6) => {
  const periode = riwayat.slice(0, jumlahPeriode).reverse();
  const nama = new Map();
  periode.forEach((r) =>
    r.pekerja.forEach((p) => {
      const key = p.nama.toLowerCase();
      if (!nama.has(key)) nama.set(key, { nama: p.nama, unit: p.unit, nilai: {} });
      nama.get(key).nilai[r.id] = p;
    }),
  );
  const baris = Array.from(nama.values()).sort(
    (a, b) => a.unit.localeCompare(b.unit) || a.nama.localeCompare(b.nama),
  );
  return { periode, baris };
};

export const periodeTeksRiwayat = (entri) => `${entri.tanggalAwal} s.d. ${entri.tanggalAkhir}`;

// Data slip gaji dari satu periode riwayat.
// Riwayat lama (sebelum tarif ikut disimpan) memakai tarif & rekening dari Master
// Pekerja saat ini; nama yang hasil hitung ulangnya beda dari jumlah tersimpan
// dilaporkan di `selisih`.
// -> { daftar: [gaji], dariMaster: [nama], selisih: [nama] }
export const gajiDariRiwayat = (entri, pekerjaDB, pengaturan) => {
  const dariMaster = [];
  const selisih = [];
  const daftar = entri.pekerja.map((p) => {
    const lengkap = p.upahHarian !== undefined;
    const db = findPekerja(pekerjaDB, p.nama) || {};
    if (!lengkap) dariMaster.push(p.nama);
    const upahHarian = lengkap ? Number(p.upahHarian) || 0 : Number(db.upahHarian) || 0;
    const upahLembur = lengkap ? Number(p.upahLembur) || 0 : Number(db.upahLembur) || 0;
    const nominalUM = lengkap ? Number(p.nominalUM) || 0 : Number(pengaturan.nominalUM) || 0;
    const H = Number(p.H) || 0;
    const L = Number(p.L) || 0;
    const UM = Number(p.UM) || 0;
    const subHarian = H * upahHarian;
    const subLembur = L * upahLembur;
    const subUM = UM * nominalUM;
    const jumlah = subHarian + subLembur + subUM;
    if (!lengkap && jumlah !== p.jumlah) selisih.push(p.nama);
    return {
      nama: p.nama,
      unit: p.unit,
      db: lengkap ? { bank: p.bank, rekening: p.rekening, atasNama: p.atasNama } : db,
      H, L, UM,
      upahHarian, upahLembur, nominalUM,
      subHarian, subLembur, subUM,
      jumlah,
    };
  });
  return { daftar, dariMaster, selisih };
};

// Bahan untuk membuat ulang file Excel dari satu periode riwayat, memakai tarif,
// hak UM, unit/jabatan, dan rekening yang tersimpan saat export.
// Riwayat lama (sebelum absen harian ikut disimpan) -> null.
export const dataExcelRiwayat = (entri, pengaturan) => {
  const lengkap =
    Array.isArray(entri.tanggalList) &&
    entri.tanggalList.length > 0 &&
    entri.pekerja.every((p) => p.absen && p.upahHarian !== undefined);
  if (!lengkap) return null;
  const nominalUM = entri.pekerja.find((p) => p.nominalUM !== undefined)?.nominalUM;
  return {
    tanggalList: entri.tanggalList,
    rekapData: entri.pekerja.map((p) => ({ nama: p.nama, absen: p.absen, tglBermasalah: [] })),
    pekerjaDB: entri.pekerja.map((p, i) => ({
      id: i + 1,
      nama: p.nama,
      unitKerja: p.unit,
      jabatan: p.jabatan || "",
      upahHarian: p.upahHarian,
      upahLembur: p.upahLembur,
      statusUM: Boolean(p.statusUM),
      bank: p.bank || "",
      rekening: p.rekening || "",
      atasNama: p.atasNama || "",
    })),
    pengaturan: { ...pengaturan, nominalUM: nominalUM ?? pengaturan.nominalUM },
  };
};
