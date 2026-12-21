// Pengaturan umum aplikasi (dulu ditulis langsung di kode).
// Disimpan di localStorage agar bisa diubah tanpa mengedit kode.

export const PENGATURAN_KEY = "pengaturan";

export const DEFAULT_PENGATURAN = {
  namaPerusahaan: "PT MULTIBANGUN ADHITAMA KONSTRUKSI",
  namaProyek: "WORKSHOP SUKAMAJU",
  kota: "BOGOR",
  unitDefault: "WORKSHOP",
  nominalUM: 15000,
  // Jam (0-23). Scan tunggal sebelum jam ini dianggap jam masuk,
  // sesudahnya dianggap jam pulang.
  batasScanMasuk: 12,
  // Jam (0-23). Jika jam masuk >= jam ini, pekerja dianggap shift malam:
  // lembur tidak dihitung otomatis dan hari tersebut ditandai "perlu dicek".
  batasShiftMalam: 15,
  // Menit. Masuk sampai 08:00 + toleransi dianggap tepat waktu saat menghitung
  // jam efektif (H): >= 7 jam = 1, >= 4 jam = 0,5, kurang dari 4 jam = 0.
  toleransiTerlambat: 60,
  // Daftar tanggal libur nasional/proyek (dd-mm-yyyy, pisahkan dengan koma).
  // Hari Minggu otomatis ditandai.
  hariLibur: "",
  // Peringatan lembur: lebih dari X jam per hari, dan berturut-turut Y hari kerja.
  batasLemburHarian: 6,
  batasHariBeruntun: 3,
  // Cek Peraturan (hanya informasi, tidak mengubah perhitungan upah):
  // sistem hari kerja (6 atau 5 hari/minggu) dan UMK bulanan (0 = tidak dicek).
  hariKerjaSeminggu: 6,
  umk: 0,
  ttdPersonaliaNama: "Hadid I",
  ttdPersonaliaJabatan: "Personalia",
  ttdLogistikNama: "Roby Supriyatna",
  ttdLogistikJabatan: "Ka Logistik Workshop",
  // Penandatangan ke-3 di sheet Rekap Excel (kosongkan keduanya untuk menghilangkan).
  ttdKepalaNama: "Fajar S",
  ttdKepalaJabatan: "Kepala Workshop",
  ttdManajerNama: "Budi Pranoto",
  ttdManajerJabatan: "Manajer Workshop",
};

// Boleh dikosongkan oleh pengguna.
const OPTIONAL_FIELDS = ["hariLibur", "ttdKepalaNama", "ttdKepalaJabatan"];

const NUMBER_FIELDS = [
  "nominalUM",
  "batasScanMasuk",
  "batasShiftMalam",
  "toleransiTerlambat",
  "batasLemburHarian",
  "batasHariBeruntun",
  "hariKerjaSeminggu",
  "umk",
];

export const normalizePengaturan = (raw) => {
  const hasil = { ...DEFAULT_PENGATURAN };
  if (!raw || typeof raw !== "object") return hasil;
  for (const key of Object.keys(DEFAULT_PENGATURAN)) {
    if (raw[key] === undefined || raw[key] === null) continue;
    if (raw[key] === "" && !OPTIONAL_FIELDS.includes(key)) continue;
    if (NUMBER_FIELDS.includes(key)) {
      const n = Number(raw[key]);
      if (Number.isFinite(n) && n >= 0) hasil[key] = n;
    } else {
      hasil[key] = String(raw[key]);
    }
  }
  hasil.hariKerjaSeminggu = hasil.hariKerjaSeminggu === 5 ? 5 : 6;
  return hasil;
};

export const loadPengaturan = (storage = globalThis.localStorage) => {
  try {
    const saved = storage?.getItem(PENGATURAN_KEY);
    return normalizePengaturan(saved ? JSON.parse(saved) : null);
  } catch {
    return { ...DEFAULT_PENGATURAN };
  }
};

export const savePengaturan = (data, storage = globalThis.localStorage) => {
  const normal = normalizePengaturan(data);
  storage?.setItem(PENGATURAN_KEY, JSON.stringify(normal));
  return normal;
};
