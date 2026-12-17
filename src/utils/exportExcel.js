import ExcelJS from "exceljs";
import { convertTerbilang } from "./terbilang.js";
import { hitungGajiSemua } from "./gaji.js";
import { jenisHari, parseHariLibur } from "./kalender.js";
import { DEFAULT_PENGATURAN } from "./pengaturan.js";

const isi = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const FILL_LIBUR = isi("FFD9D9D9");
const FILL_EDIT = isi("FFE9D5FF");
const FILL_AMANO = isi("FFCCFBF1");

const BORDER_TIPIS = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

export const buildWorkbook = (
  tanggalList,
  rekapData,
  pekerjaDB,
  pengaturan = DEFAULT_PENGATURAN,
) => {
  const { unitDefault, nominalUM } = pengaturan;

  // Satu sumber data per pekerja: dipakai untuk urutan, grup, dan isi baris.
  const baris = hitungGajiSemua(rekapData, pekerjaDB, tanggalList, pengaturan).map(
    ({ pekerja, gaji }) => ({ pekerja, gaji, db: gaji.db, unit: gaji.unit, total: gaji }),
  );
  const liburSet = parseHariLibur(pengaturan.hariLibur);
  const kolomLibur = tanggalList.map((t) => jenisHari(t, liburSet) !== "");

  const wb = new ExcelJS.Workbook();
  const periodeText =
    tanggalList.length > 0
      ? `${tanggalList[0]} s.d. ${tanggalList[tanggalList.length - 1]}`
      : "";
  const tahunPeriode =
    tanggalList.length > 0
      ? tanggalList[tanggalList.length - 1].slice(-4)
      : String(new Date().getFullYear());

  // Format Ribuan Standar Akuntansi Excel
  const formatRibuan = '_(* #,##0_);_(* (#,##0);_(* "-"??_);_(@_)';

  const beriBorder = (row) => {
    row.eachCell({ includeEmpty: true }, (c) => {
      c.border = BORDER_TIPIS;
      c.alignment = { vertical: "middle" };
    });
  };

  // =========================================================================
  // SHEET 1: ABSEN
  // =========================================================================
  const wsAbsen = wb.addWorksheet("Absen");
  wsAbsen.getCell("D1").value =
    `REKAP GAJI TENAGA KERJA HARIAN ${pengaturan.namaProyek}`;
  wsAbsen.getCell("D1").font = { bold: true, size: 14 };
  wsAbsen.getCell("A2").value = `Bagian : ${unitDefault}`;
  wsAbsen.getCell("A3").value = `Periode : ${periodeText}`;

  const headerAbsen1 = ["NO", "NAMA", "Unit Kerja"];
  const headerAbsen2 = ["", "", ""];
  tanggalList.forEach((tgl) => {
    headerAbsen1.push(tgl.substring(0, 5), "");
    headerAbsen2.push("H", "L");
  });
  headerAbsen1.push("Total", "", "UM");
  headerAbsen2.push("Hari", "Lembur", "");

  wsAbsen.addRow(headerAbsen1);
  wsAbsen.addRow(headerAbsen2);

  wsAbsen.mergeCells("A4:A5");
  wsAbsen.mergeCells("B4:B5");
  wsAbsen.mergeCells("C4:C5");
  let colAbsen = 4;
  tanggalList.forEach(() => {
    wsAbsen.mergeCells(4, colAbsen, 4, colAbsen + 1);
    colAbsen += 2;
  });
  wsAbsen.mergeCells(4, colAbsen, 4, colAbsen + 1);
  wsAbsen.mergeCells(4, colAbsen + 2, 5, colAbsen + 2);

  [4, 5].forEach((r) =>
    wsAbsen.getRow(r).eachCell({ includeEmpty: true }, (c, num) => {
      c.font = { bold: true };
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.border = BORDER_TIPIS;
      const k = Math.floor((num - 4) / 2);
      if (num >= 4 && kolomLibur[k]) c.fill = FILL_LIBUR;
    }),
  );

  baris.forEach(({ pekerja, unit, total }, index) => {
    const rowData = [index + 1, pekerja.nama, unit];
    tanggalList.forEach((tgl) => {
      rowData.push(pekerja.absen[tgl]?.H || 0, pekerja.absen[tgl]?.L || 0);
    });
    rowData.push(total.H, total.L, total.UM);

    const dataRow = wsAbsen.addRow(rowData);
    dataRow.eachCell({ includeEmpty: true }, (c, num) => {
      c.border = BORDER_TIPIS;
      c.alignment = { vertical: "middle" };
      if (num >= 4) {
        c.alignment = { horizontal: "center", vertical: "middle" };
        if (c.value === 0) c.value = "";
        else c.numFmt = "0.0";
      }
      // Kolom tanggal: tandai Minggu/libur dan sel yang diedit manual.
      const k = Math.floor((num - 4) / 2);
      if (num >= 4 && k < tanggalList.length) {
        const hari = pekerja.absen[tanggalList[k]];
        const field = (num - 4) % 2 === 0 ? "H" : "L";
        if (hari?.diedit && hari.asli && (hari[field] || 0) !== hari.asli[field]) {
          c.fill = FILL_EDIT;
          c.note = `Diedit manual. Nilai dari PDF: ${field} = ${hari.asli[field]}`;
        } else if (hari?.amano) {
          c.fill = FILL_AMANO;
          c.note =
            `Dari kartu Amano: masuk ${hari.amano.jamMasuk || "-"}, pulang ${hari.amano.jamPulang || "-"}` +
            (hari.amano.catatan ? ` (${hari.amano.catatan})` : "");
        } else if (kolomLibur[k]) {
          c.fill = FILL_LIBUR;
        }
      }
    });
  });

  wsAbsen.addRow([]);
  const ket = wsAbsen.addRow(["", "Keterangan: abu-abu = hari Minggu/libur, hijau toska = dari kartu Amano, ungu = diedit manual (lihat komentar sel)"]);
  ket.getCell(2).font = { italic: true, size: 9 };

  wsAbsen.getColumn(1).width = 5;
  wsAbsen.getColumn(2).width = 25;
  wsAbsen.getColumn(3).width = 15;
  for (let i = 4; i <= 3 + tanggalList.length * 2 + 3; i++)
    wsAbsen.getColumn(i).width = 5;

  // =========================================================================
  // SHEET 2: REKAP
  // =========================================================================
  const wsRekap = wb.addWorksheet("Rekap");

  wsRekap.getCell("A1").value = pengaturan.namaPerusahaan;
  wsRekap.getCell("A1").font = { bold: true };
  wsRekap.getCell("A2").value = `PROYEK ${pengaturan.namaProyek}`;
  wsRekap.getCell("A2").font = { bold: true };
  wsRekap.getCell("A3").value = pengaturan.kota.toUpperCase();
  wsRekap.getCell("A3").font = { bold: true };

  wsRekap.getCell("D5").value = "REKAPITULASI OPNAME HARIAN";
  wsRekap.getCell("D5").font = { bold: true, size: 14 };
  wsRekap.getCell("A6").value = `Periode                : ${periodeText}`;

  const headerRekap = [
    "NO.",
    "NAMA",
    "UNIT KERJA",
    "JUMLAH HARI",
    "UPAH (Rp/Hari)",
    "JUMLAH JAM LEMBUR",
    "UPAH (Rp/Jam)",
    "JUMLAH UANG MAKAN",
    "UANG MAKAN (Rp/Porsi)",
    "JUMLAH (Rp)",
    "BANK",
    "NOMOR REKENING",
    "ATAS NAMA REKENING",
  ];
  const rekapHeaderRow = wsRekap.addRow(headerRekap);
  rekapHeaderRow.height = 30;
  rekapHeaderRow.eachCell((cell) => {
    cell.font = { bold: true };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = BORDER_TIPIS;
  });

  const barisKosong = () => new Array(13).fill("");

  const tulisSubtotal = (nilai) => {
    const data = barisKosong();
    data[9] = nilai;
    const subRow = wsRekap.addRow(data);
    beriBorder(subRow);
    subRow.getCell(10).font = { bold: true };
    subRow.getCell(10).numFmt = formatRibuan;
  };

  let currentUnit = null;
  let groupSubtotal = 0;
  let grandTotal = 0;
  let noUrut = 1;

  baris.forEach(({ pekerja, db, unit, total }) => {
    // Header Grup Unit Kerja
    if (currentUnit !== unit) {
      if (currentUnit !== null) {
        tulisSubtotal(groupSubtotal);
        wsRekap.addRow([]); // Spacer
      }
      const data = barisKosong();
      data[1] = unit;
      const headerGroupRow = wsRekap.addRow(data);
      beriBorder(headerGroupRow);
      headerGroupRow.getCell(2).font = { bold: true };

      currentUnit = unit;
      groupSubtotal = 0;
      noUrut = 1;
    }

    const { upahHarian, upahLembur } = total;
    const totalDiterima = total.jumlah;

    groupSubtotal += totalDiterima;
    grandTotal += totalDiterima;

    const dataRow = wsRekap.addRow([
      noUrut++,
      pekerja.nama,
      unit,
      total.H,
      upahHarian,
      total.L,
      upahLembur,
      total.UM,
      nominalUM,
      totalDiterima,
      db.bank || "",
      db.rekening || "",
      db.atasNama || "",
    ]);
    beriBorder(dataRow);

    dataRow.eachCell((cell, colNum) => {
      if ([1, 4, 6, 8, 11].includes(colNum))
        cell.alignment = { horizontal: "center", vertical: "middle" };
      if ([4, 6, 8].includes(colNum)) {
        if (cell.value === 0) cell.value = "-";
        else cell.numFmt = "0.0";
      }
      if ([5, 7, 9, 10].includes(colNum)) cell.numFmt = formatRibuan;
    });
  });

  if (currentUnit !== null) tulisSubtotal(groupSubtotal);

  // GRAND TOTAL
  wsRekap.addRow([]);
  const dataGrand = barisKosong();
  dataGrand[0] = "JUMLAH";
  dataGrand[9] = grandTotal;
  const grandTotalRow = wsRekap.addRow(dataGrand);
  wsRekap.mergeCells(`A${grandTotalRow.number}:I${grandTotalRow.number}`);
  ["A", "J", "K", "L", "M"].forEach((col) => {
    grandTotalRow.getCell(col).border = {
      top: { style: "thick" },
      left: { style: "thin" },
      bottom: { style: "thick" },
      right: { style: "thin" },
    };
  });
  grandTotalRow.getCell("A").font = { bold: true };
  grandTotalRow.getCell("J").font = { bold: true };
  grandTotalRow.getCell("J").numFmt = formatRibuan;

  // TERBILANG
  const terbilangRow = wsRekap.addRow([
    "Terbilang :",
    convertTerbilang(grandTotal),
  ]);
  wsRekap.mergeCells(`B${terbilangRow.number}:M${terbilangRow.number}`);
  terbilangRow.getCell("A").font = { italic: true };
  terbilangRow.getCell("B").font = { italic: true, bold: true };

  // TANDA TANGAN
  const kota =
    pengaturan.kota.charAt(0).toUpperCase() +
    pengaturan.kota.slice(1).toLowerCase();
  wsRekap.addRow([]);
  wsRekap.addRow([]);
  wsRekap.addRow(["", `${kota}, ........................... ${tahunPeriode}`]);
  wsRekap.addRow([
    "",
    `${pengaturan.ttdPersonaliaJabatan},`,
    "",
    "",
    `${pengaturan.ttdLogistikJabatan},`,
    "",
    "",
    `${pengaturan.ttdManajerJabatan},`,
  ]);
  wsRekap.addRow([]);
  wsRekap.addRow([]);
  wsRekap.addRow([]);

  const namaTtd = wsRekap.addRow([
    "",
    pengaturan.ttdPersonaliaNama,
    "",
    "",
    pengaturan.ttdLogistikNama,
    "",
    "",
    pengaturan.ttdManajerNama,
  ]);
  namaTtd.eachCell((c) => {
    c.font = { bold: true };
    c.alignment = { horizontal: "left" };
  });

  wsRekap.columns = [
    { width: 5 },
    { width: 25 },
    { width: 18 },
    { width: 10 },
    { width: 15 },
    { width: 12 },
    { width: 15 },
    { width: 12 },
    { width: 15 },
    { width: 18 },
    { width: 10 },
    { width: 20 },
    { width: 25 },
  ];

  return { wb, periodeText };
};

export const generateExcel = async (...args) => {
  const { saveAs } = await import("file-saver");
  const { wb, periodeText } = buildWorkbook(...args);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const namaFile = `Rekap_Opname_${periodeText}`.replace(/[^\w.-]+/g, "_");
  saveAs(blob, `${namaFile}.xlsx`);
};
