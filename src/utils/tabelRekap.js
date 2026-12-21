// Bantuan tampilan tabel rekap (dipakai DataGrid & BarisRekap).
import { LABEL_STATUS } from "./rekap.js";
import { namaHari } from "./kalender.js";

// Lebar kolom total yang menempel di kanan tabel (px).
const W = { hari: 52, lembur: 60, um: 48, ba: 84 };
const KANAN = { ba: 0, um: W.ba, lembur: W.ba + W.um, hari: W.ba + W.um + W.lembur };
export const stickyKanan = (key, extra = "") => ({
  className: `sticky z-10 ${extra}`,
  style: { right: KANAN[key], width: W[key], minWidth: W[key] },
});
export const KANAN_UM = KANAN.um;

export const infoHari = (hari, tgl, jenis) => {
  const baris = [`${namaHari(tgl)}, ${tgl}${jenis ? ` (${jenis})` : ""}`];
  if (!hari || !hari.status) baris.push("Tidak ada data presensi");
  else {
    baris.push(`Masuk ${hari.jamMasuk || "-"}`, `Pulang ${hari.jamPulang || "-"}`);
    if (LABEL_STATUS[hari.status]) baris.push(LABEL_STATUS[hari.status]);
    if (hari.H === 0.5 && !hari.diedit) baris.push("Setengah hari (jam efektif 4 sampai kurang dari 7 jam)");
    if (hari.H === 0 && !hari.diedit) baris.push("Tidak dihitung hadir (jam efektif kurang dari 4 jam)");
    if (hari.amano) {
      baris.push(
        `Kartu Amano: masuk ${hari.amano.jamMasuk || "-"}, pulang ${hari.amano.jamPulang || "-"}` +
          (hari.amano.catatan ? ` (${hari.amano.catatan})` : ""),
      );
    }
  }
  if (hari?.diedit) baris.push(`Diedit manual (PDF: H ${hari.asli?.H}, L ${hari.asli?.L})`);
  return baris;
};
