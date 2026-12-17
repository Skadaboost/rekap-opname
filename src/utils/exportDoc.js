import { DEFAULT_PENGATURAN } from "./pengaturan.js";

// Mencegah karakter seperti & < > " merusak dokumen Word.
export const escapeHtml = (teks) =>
  String(teks ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const titleCase = (teks) =>
  String(teks || "")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

// Helper untuk format HTML Berita Acara 1 Pekerja.
// tanggalItems: [{ tanggal: "dd-mm-yyyy", absen: "Masuk" | "Pulang" | "Masuk & Pulang", alasan?: string }]
// opsi.tanggalBA: Date untuk mengisi "Pada hari ini ... Tanggal ..." (null = titik-titik)
export const buildSingleHtml = (
  namaAsli,
  unitAsli,
  tanggalItems,
  pengaturan = DEFAULT_PENGATURAN,
  opsi = {},
) => {
  const tglBA = opsi.tanggalBA instanceof Date ? opsi.tanggalBA : null;
  const hariBA = tglBA
    ? `<b>${escapeHtml(tglBA.toLocaleDateString("id-ID", { weekday: "long" }))}</b>`
    : "..........................";
  const tanggalBA = tglBA
    ? `<b>${escapeHtml(tglBA.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }))}</b>`
    : "..................................";
  const nama = escapeHtml(namaAsli);
  const unitKerja = escapeHtml(unitAsli);
  const proyek = escapeHtml(titleCase(pengaturan.namaProyek));
  const tableRows = tanggalItems
    .map(
      (item, index) => `
    <tr>
      <td style="padding: 3px 5px; text-align: center; border: 1px solid black;">${index + 1}</td>
      <td style="padding: 3px 5px; text-align: center; border: 1px solid black;">${escapeHtml(item.tanggal)}</td>
      <td style="padding: 3px 5px; text-align: center; border: 1px solid black;">${escapeHtml(item.absen)}</td>
      <td style="padding: 3px 5px; border: 1px solid black;">${escapeHtml(item.alasan || "")}</td>
    </tr>
  `,
    )
    .join("");

  return `
    <div class="ba-page">
      <h3 style="text-align: center; font-size: 13pt; font-weight: bold; margin-top: 0; margin-bottom: 10px; text-transform: uppercase;">
        BERITA ACARA ABSENSI BERMASALAH
      </h3>
      
      <p style="text-align: justify; line-height: 1.2; margin-bottom: 8px;">
        Pada hari ini, ${hariBA} Tanggal ${tanggalBA}, bertempat di ${proyek}, saya yang bertanda tangan di bawah ini :
      </p>
      
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px; line-height: 1.3;">
        <tr>
          <td style="width: 18%; vertical-align: top;">Nama</td>
          <td style="width: 82%;">: <b>${nama}</b></td>
        </tr>
        <tr>
          <td style="vertical-align: top;">Unit Kerja</td>
          <td>: ${unitKerja}</td>
        </tr>
        <tr>
          <td style="vertical-align: top;">Proyek</td>
          <td>: ${proyek}</td>
        </tr>
      </table>
      
      <p style="line-height: 1.2; margin-bottom: 6px;">
        Bahwa pekerja tersebut tidak dapat menggunakan aplikasi absensi pada :
      </p>
      
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px;">
        <thead>
          <tr style="background-color: #f2f2f2;">
            <th style="padding: 4px; width: 10%; border: 1px solid black; text-align: center;">No</th>
            <th style="padding: 4px; width: 30%; border: 1px solid black; text-align: center;">Tanggal</th>
            <th style="padding: 4px; width: 25%; border: 1px solid black; text-align: center;">Absen</th>
            <th style="padding: 4px; width: 35%; border: 1px solid black; text-align: center;">Alasan</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>
      
      <p style="text-align: justify; line-height: 1.2; margin-bottom: 6px;">
        Sehingga absensi harus dibackup dengan mesin finger dan kartu amano. Oleh karena itu, saya mohon agar absensi selama periode tersebut tidak dihitung sebagai ketidakhadiran.
      </p>
      
      <p style="text-align: justify; line-height: 1.2; margin-bottom: 20px;">
        Demikian berita acara ini dibuat atas perhatiannya dan bantuannya saya ucapkan terima kasih.
      </p>
      
      <table style="width: 100%; border-collapse: collapse; text-align: center;">
        <tr>
          <td style="width: 33%; vertical-align: top;">
            <b>Dibuat Oleh,</b><br><br><br><br>
            <u><b>${nama}</b></u><br>
            ${unitKerja}
          </td>
          <td style="width: 33%; vertical-align: top;">
            <b>Mengetahui,</b><br><br><br><br>
            <u><b>${escapeHtml(pengaturan.ttdLogistikNama)}</b></u><br>
            ${escapeHtml(pengaturan.ttdLogistikJabatan)}
          </td>
          <td style="width: 33%; vertical-align: top;">
            <b> </b><br><br><br><br>
            <u><b>${escapeHtml(pengaturan.ttdManajerNama)}</b></u><br>
            ${escapeHtml(pengaturan.ttdManajerJabatan)}
          </td>
        </tr>
      </table>
    </div>
  `;
};

// 1. DIBUAT 1 PER 1 (PER PEKERJA)
export const generateBeritaAcara = (
  nama,
  unitKerja,
  tanggalItems,
  pengaturan = DEFAULT_PENGATURAN,
  opsi = {},
) => {
  const htmlBody = buildSingleHtml(nama, unitKerja, tanggalItems, pengaturan, opsi);
  downloadDoc(htmlBody, `Berita_Acara_${namaFileAman(nama)}.doc`);
};

// 2. DISATUKAN JADI 1 FILE GABUNGAN (SEMUA PEKERJA BERMASALAH)
export const generateBeritaAcaraMassal = (
  pekerjaBermasalahList,
  periodeText = "",
  pengaturan = DEFAULT_PENGATURAN,
  opsi = {},
) => {
  if (pekerjaBermasalahList.length === 0) {
    alert("Tidak ada pekerja yang memiliki absensi bermasalah!");
    return;
  }

  // Menggabungkan setiap BA dengan tag pemutus halaman khusus MS Word
  const combinedBody = pekerjaBermasalahList
    .map((p, index) => {
      const pageHtml = buildSingleHtml(
        p.nama,
        p.unitKerja,
        p.tanggalItems,
        pengaturan,
        opsi,
      );
      if (index < pekerjaBermasalahList.length - 1) {
        return (
          pageHtml +
          `<br clear="all" style="page-break-before: always; mso-break-type: section-break;" />`
        );
      }
      return pageHtml;
    })
    .join("");

  downloadDoc(
    combinedBody,
    `Berita_Acara_Gabungan_${namaFileAman(periodeText)}.doc`,
  );
};

export const namaFileAman = (teks) => String(teks).replace(/[^\w.-]+/g, "_");

// Helper proses download
export const downloadDoc = (htmlBodyContent, fileName, judul = "Berita Acara") => {
  const htmlContent = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8">
      <title>${escapeHtml(judul)}</title>
      <!--[if gte mso 9]>
      <xml>
        <w:WordDocument>
          <w:View>Print</w:View>
          <w:Zoom>100</w:Zoom>
          <w:DoNotOptimizeForBrowser/>
        </w:WordDocument>
      </xml>
      <![endif]-->
      <style>
        @page {
          size: A4 portrait;
          margin: 1.2cm 1.8cm 1.2cm 1.8cm;
        }
        body {
          font-family: 'Times New Roman', serif;
          font-size: 10.5pt;
          color: #000000;
        }
        p {
          margin: 0;
          padding: 0;
        }
        table {
          border-collapse: collapse;
        }
        .slip { page-break-inside: avoid; }
        .ba-page {
          page-break-inside: avoid;
        }
      </style>
    </head>
    <body>
      ${htmlBodyContent}
    </body>
    </html>
  `;

  const blob = new Blob(["\ufeff", htmlContent], {
    type: "application/msword",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
