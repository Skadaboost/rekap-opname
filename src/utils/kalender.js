// Penanda hari Minggu & hari libur.
import { parseDate } from "./rekap.js";

const TGL = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/;

// "25-12-2026, 1/1/2027" -> Set{"25-12-2026","01-01-2027"}
export const parseHariLibur = (teks) => {
  const hasil = new Set();
  String(teks || "")
    .split(/[\s,;]+/)
    .forEach((t) => {
      const m = TGL.exec(t.trim());
      if (m) hasil.add(`${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}-${m[3]}`);
    });
  return hasil;
};

export const namaHari = (tgl) =>
  parseDate(tgl).toLocaleDateString("id-ID", { weekday: "long" });

// "minggu" | "libur" | ""
export const jenisHari = (tgl, liburSet) => {
  if (liburSet?.has(tgl)) return "libur";
  if (parseDate(tgl).getDay() === 0) return "minggu";
  return "";
};
