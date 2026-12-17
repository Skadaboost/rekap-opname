// Utilitas Master Data Pekerja: penyimpanan, validasi, dan pencocokan nama.

export const PEKERJA_KEY = "dataPekerja";

export const FORM_PEKERJA_KOSONG = {
  nama: "",
  unitKerja: "WORKSHOP",
  jabatan: "",
  upahHarian: "",
  upahLembur: "",
  statusUM: false,
  bank: "",
  rekening: "",
  atasNama: "",
};

// Nama dibandingkan tanpa peduli huruf besar/kecil, spasi ganda, dan titik/koma.
export const normalizeNama = (nama) =>
  String(nama || "")
    .toLowerCase()
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const findPekerja = (pekerjaDB, nama) => {
  const key = normalizeNama(nama);
  if (!key) return undefined;
  return pekerjaDB.find((p) => normalizeNama(p.nama) === key);
};

// Indeks nama (dinormalisasi) -> data Master, untuk pencarian cepat banyak nama.
// Sama seperti findPekerja: bila ada nama kembar, yang pertama dipakai.
export const buatIndexPekerja = (pekerjaDB) => {
  const index = new Map();
  pekerjaDB.forEach((p) => {
    const key = normalizeNama(p.nama);
    if (key && !index.has(key)) index.set(key, p);
  });
  return index;
};

// Satu-satunya sumber nama unit kerja, dipakai di tabel, Excel, dan Berita Acara.
export const getUnitKerja = (dbItem, unitDefault = "WORKSHOP") =>
  String(dbItem?.unitKerja || unitDefault || "")
    .trim()
    .toUpperCase();

// Validasi + normalisasi data hasil import (restore) atau localStorage.
// Mengembalikan { data, errors }.
export const sanitizePekerjaList = (raw) => {
  if (!Array.isArray(raw)) {
    return { data: [], errors: ["File tidak berisi daftar pekerja."] };
  }
  const errors = [];
  const data = [];
  const usedIds = new Set();
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object" || !String(item.nama || "").trim()) {
      errors.push(`Baris ${idx + 1}: nama pekerja kosong / tidak valid.`);
      return;
    }
    let id = item.id;
    if (id === undefined || id === null || usedIds.has(id)) {
      id = Date.now() + idx + Math.random();
    }
    usedIds.add(id);
    data.push({
      id,
      nama: String(item.nama).trim(),
      unitKerja: String(item.unitKerja || "WORKSHOP").trim(),
      jabatan: String(item.jabatan || "").trim(),
      upahHarian: Number(item.upahHarian) || 0,
      upahLembur: Number(item.upahLembur) || 0,
      statusUM: item.statusUM === true || item.statusUM === "true",
      bank: String(item.bank || ""),
      rekening: String(item.rekening || ""),
      atasNama: String(item.atasNama || ""),
    });
  });
  return { data, errors };
};

export const loadPekerjaDB = (storage = globalThis.localStorage) => {
  try {
    const saved = storage?.getItem(PEKERJA_KEY);
    return saved ? sanitizePekerjaList(JSON.parse(saved)).data : [];
  } catch {
    return [];
  }
};

export const savePekerjaDB = (list, storage = globalThis.localStorage) => {
  storage?.setItem(PEKERJA_KEY, JSON.stringify(list));
};
