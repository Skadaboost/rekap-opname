// Menyimpan rekap yang sedang dikerjakan agar tidak hilang saat halaman di-refresh.
export const SESI_KEY = "rekapSesi";

export const loadSesi = (storage = globalThis.localStorage) => {
  try {
    const s = JSON.parse(storage?.getItem(SESI_KEY) || "null");
    if (s && Array.isArray(s.tanggalList) && Array.isArray(s.rekapData)) return s;
  } catch {
    /* data rusak: abaikan */
  }
  return null;
};

export const saveSesi = (sesi, storage = globalThis.localStorage) => {
  try {
    if (sesi) storage?.setItem(SESI_KEY, JSON.stringify(sesi));
    else storage?.removeItem(SESI_KEY);
  } catch (e) {
    console.warn("Sesi rekap tidak bisa disimpan:", e);
  }
};

export const labelPeriode = (tanggalList) =>
  tanggalList.length > 0
    ? `${tanggalList[0]} s.d. ${tanggalList[tanggalList.length - 1]}`
    : "-";
