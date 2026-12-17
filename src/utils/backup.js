// Backup & restore semua data: master pekerja, pengaturan, dan riwayat.
import { sanitizePekerjaList } from "./pekerja.js";
import { normalizePengaturan } from "./pengaturan.js";
import { sanitizeRiwayat } from "./riwayat.js";

export const buatBackup = ({ pekerja, pengaturan, riwayat }) => ({
  aplikasi: "rekap-opname",
  versi: 2,
  dibuat: new Date().toISOString(),
  pekerja,
  pengaturan,
  riwayat,
});

// Menerima format lama (array pekerja) maupun format baru (objek).
export const bacaBackup = (raw) => {
  if (Array.isArray(raw)) {
    const { data, errors } = sanitizePekerjaList(raw);
    return { pekerja: data, pengaturan: null, riwayat: null, errors };
  }
  if (raw && typeof raw === "object" && Array.isArray(raw.pekerja)) {
    const { data, errors } = sanitizePekerjaList(raw.pekerja);
    return {
      pekerja: data,
      pengaturan: raw.pengaturan ? normalizePengaturan(raw.pengaturan) : null,
      riwayat: Array.isArray(raw.riwayat) ? sanitizeRiwayat(raw.riwayat) : null,
      errors,
    };
  }
  return { pekerja: [], pengaturan: null, riwayat: null, errors: ["File bukan backup Rekap Opname."] };
};
