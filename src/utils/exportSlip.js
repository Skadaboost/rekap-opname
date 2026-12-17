// Slip gaji per pekerja (file Word, 2 slip per halaman A4).
import { escapeHtml, downloadDoc, namaFileAman } from "./exportDoc.js";
import { hitungGajiSemua, formatRupiah } from "./gaji.js";
import { convertTerbilang } from "./terbilang.js";
import { DEFAULT_PENGATURAN } from "./pengaturan.js";

const SEL = "padding: 2px 6px; border: 1px solid black;";
const KANAN = `${SEL} text-align: right;`;
const angka = (n) => (Number(n) || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });

export const buildSlipHtml = (gaji, periodeText, pengaturan = DEFAULT_PENGATURAN) => {
  const e = escapeHtml;
  const rekening = gaji.db.bank
    ? `${e(gaji.db.bank)} - ${e(gaji.db.rekening)}${gaji.db.atasNama ? ` a/n ${e(gaji.db.atasNama)}` : ""}`
    : "-";
  return `
    <!-- Bingkai berupa tabel 1 sel: border <div> di Word berubah jadi border paragraf
         dan bisa hilang pada slip yang berurutan. -->
    <table class="slip" width="100%" style="width: 100%; border-collapse: collapse;">
    <tr><td width="100%" style="width: 100%; border: 1.5pt solid black; padding: 8px 12px;">
      <table width="100%" style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="font-weight: bold;">${e(pengaturan.namaPerusahaan)}<br>PROYEK ${e(pengaturan.namaProyek)}</td>
          <td style="text-align: right; font-weight: bold; font-size: 13pt;">SLIP GAJI HARIAN</td>
        </tr>
      </table>
      <hr style="border: 0; border-top: 1px solid black; margin: 4px 0 6px;">
      <table width="100%" style="width: 100%; border-collapse: collapse; margin-bottom: 6px;">
        <tr><td style="width: 18%;">Nama</td><td>: <b>${e(gaji.nama)}</b></td>
            <td style="width: 15%;">Periode</td><td>: ${e(periodeText)}</td></tr>
        <tr><td>Unit Kerja</td><td>: ${e(gaji.unit)}</td>
            <td>Rekening</td><td>: ${rekening}</td></tr>
      </table>
      <table width="100%" style="width: 100%; border-collapse: collapse;">
        <tr style="background-color: #f2f2f2;">
          <th style="${SEL}">Uraian</th><th style="${SEL}">Jumlah</th>
          <th style="${SEL}">Tarif (Rp)</th><th style="${SEL}">Subtotal (Rp)</th>
        </tr>
        <tr><td style="${SEL}">Upah harian</td><td style="${KANAN}">${angka(gaji.H)} hari</td>
            <td style="${KANAN}">${angka(gaji.upahHarian)}</td><td style="${KANAN}">${angka(gaji.subHarian)}</td></tr>
        <tr><td style="${SEL}">Lembur</td><td style="${KANAN}">${angka(gaji.L)} jam</td>
            <td style="${KANAN}">${angka(gaji.upahLembur)}</td><td style="${KANAN}">${angka(gaji.subLembur)}</td></tr>
        <tr><td style="${SEL}">Uang makan</td><td style="${KANAN}">${angka(gaji.UM)} porsi</td>
            <td style="${KANAN}">${angka(gaji.nominalUM)}</td><td style="${KANAN}">${angka(gaji.subUM)}</td></tr>
        <tr><td colspan="3" style="${SEL} font-weight: bold;">TOTAL DITERIMA</td>
            <td style="${KANAN} font-weight: bold;">${e(formatRupiah(gaji.jumlah))}</td></tr>
      </table>
      <p style="margin: 4px 0 8px; font-style: italic;">Terbilang: ${e(convertTerbilang(gaji.jumlah))}</p>
      <table width="100%" style="width: 100%; border-collapse: collapse; text-align: center;">
        <tr>
          <td style="width: 50%;">Diterima oleh,<br><br><br><u><b>${e(gaji.nama)}</b></u></td>
          <td style="width: 50%;">${e(pengaturan.ttdPersonaliaJabatan)},<br><br><br><u><b>${e(pengaturan.ttdPersonaliaNama)}</b></u></td>
        </tr>
      </table>
    </td></tr>
    </table>
    <p style="margin: 0; line-height: 14px;">&nbsp;</p>`;
};

// Gabungkan slip (2 per halaman).
export const gabungSlipHtml = (daftarGaji, periodeText, pengaturan) => {
  const slips = daftarGaji.map((gaji) => buildSlipHtml(gaji, periodeText, pengaturan));
  return slips
    .map((slip, i) =>
      i % 2 === 1 && i < slips.length - 1
        ? slip + '<br clear="all" style="page-break-before: always; mso-break-type: section-break;" />'
        : slip,
    )
    .join("");
};

export const buildSlipSemuaHtml = (tanggalList, rekapData, pekerjaDB, pengaturan) => {
  const periodeText =
    tanggalList.length > 0 ? `${tanggalList[0]} s.d. ${tanggalList[tanggalList.length - 1]}` : "";
  const daftar = hitungGajiSemua(rekapData, pekerjaDB, tanggalList, pengaturan).map(({ gaji }) => gaji);
  return { periodeText, html: gabungSlipHtml(daftar, periodeText, pengaturan) };
};

export const generateSlipGaji = (tanggalList, rekapData, pekerjaDB, pengaturan) => {
  const { html, periodeText } = buildSlipSemuaHtml(tanggalList, rekapData, pekerjaDB, pengaturan);
  downloadDoc(html, `Slip_Gaji_${namaFileAman(periodeText)}.doc`, "Slip Gaji");
};

// Slip dari Riwayat Rekap: semua pekerja periode itu, atau satu pekerja (nama).
export const generateSlipRiwayat = (daftarGaji, periodeText, pengaturan, nama) => {
  const html = gabungSlipHtml(daftarGaji, periodeText, pengaturan);
  const akhiran = nama ? `${namaFileAman(nama)}_` : "";
  downloadDoc(html, `Slip_Gaji_${akhiran}${namaFileAman(periodeText)}.doc`, "Slip Gaji");
};
