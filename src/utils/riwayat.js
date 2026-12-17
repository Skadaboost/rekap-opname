// Riwayat rekap per periode (disimpan setiap kali export Excel).
import { hitungGajiSemua } from "./gaji.js";
import { labelPeriode } from "./sesi.js";

export const RIWAYAT_KEY = "riwayatRekap";
export const MAKS_RIWAYAT = 52;

export const buatEntriRiwayat = (tanggalList, rekapData, pekerjaDB, pengaturan, now = new Date()) => {
  const daftar = hitungGajiSemua(rekapData, pekerjaDB, tanggalList, pengaturan);
  return {
    id: `${tanggalList[0]}_${tanggalList[tanggalList.length - 1]}`,
    periode: labelPeriode(tanggalList),
    tanggalAwal: tanggalList[0],
    tanggalAkhir: tanggalList[tanggalList.length - 1],
    disimpan: now.toISOString(),
    pekerja: daftar.map(({ gaji }) => ({
      nama: gaji.nama,
      unit: gaji.unit,
      H: gaji.H,
      L: gaji.L,
      UM: gaji.UM,
      jumlah: gaji.jumlah,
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
