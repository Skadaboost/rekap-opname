import ExcelJS from "exceljs";
import { convertTerbilang } from "./terbilang.js";
import { rekapPerUnit } from "./gaji.js";
import { jenisHari, parseHariLibur } from "./kalender.js";
import { DEFAULT_PENGATURAN } from "./pengaturan.js";

// Format mengikuti workbook acuan "Opname harian workshop"
// (sheet "Absen HK WS" dan "Rekap HK WS").
export const SHEET_ABSEN = "Absen HK WS";
export const SHEET_REKAP = "Rekap HK WS";

const isi = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const FILL_LIBUR = isi("FFD9D9D9");
const FILL_EDIT = isi("FFE9D5FF");
const FILL_AMANO = isi("FFCCFBF1");

const TIPIS = { style: "thin" };
const HAIR = { style: "hair" };
const BORDER_TIPIS = { top: TIPIS, left: TIPIS, bottom: TIPIS, right: TIPIS };
const BORDER_DATA = { top: HAIR, left: TIPIS, bottom: HAIR, right: TIPIS };

const FMT_RIBUAN = '_(* #,##0_);_(* \\(#,##0\\);_(* "-"??_);_(@_)';
const FMT_DESIMAL = '_(* #,##0.0_);_(* \\(#,##0.0\\);_(* "-"_);_(@_)';
const FMT_JUMLAH = '_-* #,##0_-;\\-* #,##0_-;_-* "-"_-;_-@_-';

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const pecahTanggal = (tgl) => tgl.split("-").map(Number); // [d, m, y]

// "10 s.d. 23 September 2026" / "28 November s.d. 11 Desember 2026"
export const periodePanjang = (tanggalList) => {
  if (tanggalList.length === 0) return "";
  const [d1, m1, y1] = pecahTanggal(tanggalList[0]);
  const [d2, m2, y2] = pecahTanggal(tanggalList[tanggalList.length - 1]);
  const akhir = `${d2} ${BULAN[m2 - 1]} ${y2}`;
  if (y1 !== y2) return `${d1} ${BULAN[m1 - 1]} ${y1} s.d. ${akhir}`;
  if (m1 !== m2) return `${d1} ${BULAN[m1 - 1]} s.d. ${akhir}`;
  return `${d1} s.d. ${akhir}`;
};

export const tanggalPanjang = (date) =>
  `${date.getDate()} ${BULAN[date.getMonth()]} ${date.getFullYear()}`;

// Tanggal Excel asli (tengah malam UTC agar tidak bergeser zona waktu).
const keTanggalExcel = (tgl) => {
  const [d, m, y] = pecahTanggal(tgl);
  return new Date(Date.UTC(y, m - 1, d));
};

const huruf = (n) => {
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

// Rumus Excel + hasil yang sudah dihitung aplikasi (tampil walau belum dihitung ulang).
const rumus = (formula, result) => ({ formula, result });

export const buildWorkbook = (
  tanggalList,
  rekapData,
  pekerjaDB,
  pengaturan = DEFAULT_PENGATURAN,
  opsi = {},
) => {
  const tanggalCetak = opsi.tanggalCetak || new Date();
  const liburSet = parseHariLibur(pengaturan.hariLibur);
  const kolomLibur = tanggalList.map((t) => jenisHari(t, liburSet) !== "");
  const periodeText =
    tanggalList.length > 0
      ? `${tanggalList[0]} s.d. ${tanggalList[tanggalList.length - 1]}`
      : "";
  const periode = periodePanjang(tanggalList);

  // Pengelompokan yang sama dengan Preview Rekap Upah di aplikasi.
  const { grup, total: grandTotal } = rekapPerUnit(rekapData, pekerjaDB, tanggalList, pengaturan);

  const wb = new ExcelJS.Workbook();
  wb.calcProperties.fullCalcOnLoad = true;

  // =========================================================================
  // SHEET: ABSEN HK WS
  // =========================================================================
  const ws = wb.addWorksheet(SHEET_ABSEN, {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.236, right: 0.236, top: 0.748, bottom: 0.748, header: 0.315, footer: 0.315 },
    },
  });
  const n = tanggalList.length;
  const kolH = (k) => 4 + 2 * k;
  const c0 = 4 + 2 * n; // kolom pertama setelah kolom tanggal
  const K = {
    totHari: c0,
    totLembur: c0 + 1,
    upahHari: c0 + 2,
    upahLembur: c0 + 3,
    rpHari: c0 + 4,
    rpLembur: c0 + 5,
    umSat: c0 + 6,
    umUpah: c0 + 7,
    umN: c0 + 8,
    piket: c0 + 9,
    total: c0 + 10,
    bank: c0 + 11,
    rekening: c0 + 12,
    atasNama: c0 + 13,
    um: c0 + 14,
  };
  const kolAkhir = K.um;
  const fontA = (extra = {}) => ({ name: "Arial", size: 10, ...extra });

  ws.getCell(1, 1).value = `REKAP GAJI TENAGA KERJA HARIAN ${pengaturan.namaProyek}`;
  ws.getCell(1, 1).font = fontA({ size: 11, bold: true });
  ws.getCell(1, 1).alignment = { horizontal: "center" };
  ws.mergeCells(1, 1, 1, K.atasNama);
  ws.getRow(1).height = 15;
  ws.getCell(2, 1).value = `Bagian : ${pengaturan.unitDefault}`;
  ws.getCell(2, 1).font = fontA();
  ws.mergeCells(2, 1, 2, 3);

  // Baris tiap pekerja di sheet Absen (dipakai rumus sheet Rekap).
  const barisAbsen = new Map();

  const tulisHeaderAbsen = (r) => {
    const r2 = r + 1;
    const set = (row, col, value) => {
      ws.getCell(row, col).value = value;
    };
    [[1, "NO"], [2, "NAMA"], [3, "Unit Kerja"]].forEach(([c, v]) => {
      set(r, c, v);
      ws.mergeCells(r, c, r2, c);
    });
    tanggalList.forEach((tgl, k) => {
      const c = kolH(k);
      set(r, c, keTanggalExcel(tgl));
      ws.getCell(r, c).numFmt = "d-mmm";
      ws.mergeCells(r, c, r, c + 1);
      set(r2, c, "H");
      set(r2, c + 1, "L");
    });
    [
      [K.totHari, "Total", ["Hari", "Lembur"]],
      [K.upahHari, "UPAH ( RP )", ["Hari", "Lembur"]],
      [K.rpHari, "LEMBUR ( RP )", ["Hari", "Lembur"]],
      [K.umSat, "UANG MAKAN ( RP )", ["SAT", "UPAH ", "N = sat x upah"]],
    ].forEach(([c, judul, sub]) => {
      set(r, c, judul);
      ws.mergeCells(r, c, r, c + sub.length - 1);
      sub.forEach((s, i) => set(r2, c + i, s));
    });
    [
      [K.piket, "PIKET"],
      [K.total, "TOTAL"],
      [K.bank, "BANK"],
      [K.rekening, "REKENING"],
      [K.atasNama, "A/N"],
      [K.um, "UM"],
    ].forEach(([c, v]) => {
      set(r, c, v);
      ws.mergeCells(r, c, r2, c);
    });
    for (const row of [r, r2]) {
      for (let c = 1; c <= kolAkhir; c++) {
        const cell = ws.getCell(row, c);
        cell.font = fontA({ bold: true });
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.border = BORDER_TIPIS;
        const k = Math.floor((c - 4) / 2);
        if (c >= 4 && k < n && kolomLibur[k]) cell.fill = FILL_LIBUR;
      }
    }
  };

  const tulisBarisAbsen = (r, no, pekerja, gaji, barisPertama) => {
    const row = ws.getRow(r);
    const ref = (c) => `${huruf(c)}${r}`;
    row.getCell(1).value = barisPertama ? no : rumus(`A${r - 1}+1`, no);
    row.getCell(2).value = pekerja.nama;
    row.getCell(3).value = gaji.jabatan || gaji.unit;

    tanggalList.forEach((tgl, k) => {
      const hari = pekerja.absen[tgl];
      ["H", "L"].forEach((field, i) => {
        const cell = row.getCell(kolH(k) + i);
        const nilai = Number(hari?.[field]) || 0;
        if (nilai) cell.value = nilai;
        cell.numFmt = FMT_DESIMAL;
        if (hari?.diedit && hari.asli && (hari[field] || 0) !== hari.asli[field]) {
          cell.fill = FILL_EDIT;
          cell.note = `Diedit manual. Nilai dari PDF: ${field} = ${hari.asli[field]}`;
        } else if (hari?.amano) {
          cell.fill = FILL_AMANO;
          cell.note =
            `Dari kartu Amano: masuk ${hari.amano.jamMasuk || "-"}, pulang ${hari.amano.jamPulang || "-"}` +
            (hari.amano.catatan ? ` (${hari.amano.catatan})` : "");
        } else if (kolomLibur[k]) {
          cell.fill = FILL_LIBUR;
        }
      });
    });

    const jumlahKolom = (offset) =>
      n > 0 ? `SUM(${tanggalList.map((_, k) => ref(kolH(k) + offset)).join(",")})` : "0";
    row.getCell(K.totHari).value = rumus(jumlahKolom(0), gaji.H);
    row.getCell(K.totLembur).value = rumus(jumlahKolom(1), gaji.L);
    row.getCell(K.upahHari).value = gaji.upahHarian;
    row.getCell(K.upahLembur).value = gaji.upahLembur;
    row.getCell(K.rpHari).value = rumus(`${ref(K.totHari)}*${ref(K.upahHari)}`, gaji.subHarian);
    row.getCell(K.rpLembur).value = rumus(`${ref(K.totLembur)}*${ref(K.upahLembur)}`, gaji.subLembur);
    row.getCell(K.umSat).value = rumus(ref(K.um), gaji.UM);
    row.getCell(K.umUpah).value = gaji.nominalUM;
    row.getCell(K.umN).value = rumus(`${ref(K.umUpah)}*${ref(K.umSat)}`, gaji.subUM);
    row.getCell(K.total).value = rumus(
      `${ref(K.umN)}+${ref(K.rpLembur)}+${ref(K.rpHari)}`,
      gaji.jumlah,
    );
    row.getCell(K.bank).value = gaji.db.bank || "";
    row.getCell(K.rekening).value = gaji.db.rekening || "";
    row.getCell(K.atasNama).value = gaji.db.atasNama || "";
    // Porsi uang makan dihitung aplikasi per hari (L >= 4 → 1, >= 7 → 2, >= 12 → 3),
    // hanya untuk pekerja yang berhak UM.
    row.getCell(K.um).value = gaji.UM;

    for (let c = 1; c <= kolAkhir; c++) {
      const cell = row.getCell(c);
      cell.font = fontA();
      cell.border = BORDER_TIPIS;
      cell.alignment = {
        vertical: "middle",
        horizontal: (c >= 2 && c <= 3) || c === K.atasNama ? "left" : "center",
      };
    }
    [K.totHari, K.totLembur].forEach((c) => (row.getCell(c).numFmt = "0.0"));
    [K.upahHari, K.upahLembur, K.rpHari, K.rpLembur, K.umUpah, K.umN, K.piket, K.total].forEach(
      (c) => (row.getCell(c).numFmt = FMT_RIBUAN),
    );
    row.getCell(K.rekening).numFmt = "@";
  };

  let r = 3;
  grup.forEach((g, gi) => {
    if (gi > 0) r += 2; // dua baris kosong antar tabel
    ws.getCell(r, 1).value = `Periode : ${periode}`;
    ws.getCell(r, 1).font = fontA();
    r += 1;
    tulisHeaderAbsen(r);
    r += 2;
    g.baris.forEach(({ no, pekerja, gaji }, i) => {
      tulisBarisAbsen(r, no, pekerja, gaji, i === 0);
      barisAbsen.set(pekerja, r);
      r += 1;
    });
  });

  r += 1;
  ws.getCell(r, 2).value =
    "Keterangan: abu-abu = hari Minggu/libur, hijau toska = dari kartu Amano, ungu = diedit manual (lihat komentar sel)";
  ws.getCell(r, 2).font = fontA({ italic: true, size: 9 });

  ws.getColumn(1).width = 4;
  ws.getColumn(2).width = 20;
  ws.getColumn(3).width = 12.6;
  tanggalList.forEach((_, k) => {
    ws.getColumn(kolH(k)).width = 5.9;
    ws.getColumn(kolH(k) + 1).width = 4.7;
  });
  ws.getColumn(K.totHari).width = 6;
  ws.getColumn(K.totLembur).width = 8;
  [K.upahHari, K.upahLembur, K.rpHari, K.rpLembur, K.umUpah, K.umN, K.total].forEach(
    (c) => (ws.getColumn(c).width = 12),
  );
  ws.getColumn(K.umSat).width = 6;
  ws.getColumn(K.piket).width = 8;
  ws.getColumn(K.bank).width = 8;
  ws.getColumn(K.rekening).width = 14;
  ws.getColumn(K.atasNama).width = 18;
  ws.getColumn(K.um).width = 5;

  // =========================================================================
  // SHEET: REKAP HK WS
  // =========================================================================
  const wr = wb.addWorksheet(SHEET_REKAP, {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.5, right: 0.3, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 },
    },
  });
  const fontT = (extra = {}) => ({ name: "Tahoma", size: 10, ...extra });
  const absenRef = (c, baris) => `'${SHEET_ABSEN}'!${huruf(c)}${baris}`;

  [pengaturan.namaPerusahaan, `PROYEK ${pengaturan.namaProyek}`, pengaturan.kota.toUpperCase()].forEach(
    (teks, i) => {
      const cell = wr.getCell(i + 1, 1);
      cell.value = teks;
      cell.font = fontT({ bold: true });
      cell.alignment = { vertical: "middle" };
    },
  );

  wr.getCell("A6").value = "REKAPITULASI OPNAME HARIAN";
  wr.getCell("A6").font = fontT({ size: 12, bold: true });
  wr.getCell("A6").alignment = { horizontal: "center", vertical: "middle" };
  wr.mergeCells("A6:O6");
  wr.getCell("A7").value = "  Periode";
  wr.getCell("D7").value = "  :  ";
  wr.getCell("E7").value = periode;
  ["A7", "D7", "E7"].forEach((a) => (wr.getCell(a).font = fontT()));

  // Header 3 baris (9-11)
  [
    ["A", "A", "NO."],
    ["B", "D", "NAMA"],
    ["E", "E", "UNIT\nKERJA"],
    ["F", "F", "JUMLAH\nHARI"],
    ["G", "G", "UPAH\n(Rp/Hari)"],
    ["H", "H", "JUMLAH\nJAM\nLEMBUR"],
    ["I", "I", "UPAH\n(Rp/Jam)"],
    ["J", "J", "JUMLAH\nUM"],
    ["K", "K", "UPAH\n(Rp/Porsi)"],
    ["L", "L", "JUMLAH\n(Rp)"],
    ["M", "M", "BANK"],
    ["N", "N", "NOMOR\nREKENING"],
    ["O", "O", "ATAS\nNAMA\nREKENING"],
  ].forEach(([dari, sampai, teks]) => {
    wr.getCell(`${dari}9`).value = teks;
    wr.mergeCells(`${dari}9:${sampai}11`);
  });
  for (let row = 9; row <= 11; row++) {
    for (let c = 1; c <= 15; c++) {
      const cell = wr.getCell(row, c);
      cell.font = fontT({ bold: true });
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = BORDER_TIPIS;
    }
  }

  const gayaBaris = (row) => {
    for (let c = 1; c <= 15; c++) {
      const cell = wr.getCell(row, c);
      cell.font = fontT();
      cell.border = BORDER_DATA;
      cell.alignment = { vertical: "middle", horizontal: "center" };
    }
  };

  let rr = 12;
  const selSubtotal = [];
  grup.forEach((g) => {
    gayaBaris(rr);
    wr.mergeCells(rr, 2, rr, 4);
    wr.getCell(rr, 2).value = g.unit;
    wr.getCell(rr, 2).font = fontT({ bold: true });
    rr += 1;

    const awal = rr;
    g.baris.forEach(({ no, pekerja, gaji }, i) => {
      gayaBaris(rr);
      const ra = barisAbsen.get(pekerja);
      const cell = (col) => wr.getCell(`${col}${rr}`);
      cell("A").value = i === 0 ? no : rumus(`A${rr - 1}+1`, no);
      wr.mergeCells(`B${rr}:D${rr}`);
      cell("B").value = pekerja.nama;
      cell("B").alignment = { vertical: "middle", horizontal: "left" };
      cell("E").value = gaji.jabatan || gaji.unit;
      cell("F").value = rumus(absenRef(K.totHari, ra), gaji.H);
      cell("G").value = gaji.upahHarian;
      cell("H").value = rumus(absenRef(K.totLembur, ra), gaji.L);
      cell("I").value = gaji.upahLembur;
      cell("J").value = rumus(absenRef(K.um, ra), gaji.UM);
      cell("K").value = gaji.nominalUM;
      cell("L").value = rumus(`+(F${rr}*G${rr})+(H${rr}*I${rr})+(J${rr}*K${rr})`, gaji.jumlah);
      cell("M").value = gaji.db.bank || "";
      cell("N").value = gaji.db.rekening || "";
      cell("O").value = gaji.db.atasNama || "";
      cell("O").alignment = { vertical: "middle", horizontal: "left" };
      cell("L").alignment = { vertical: "middle", horizontal: "right" };
      ["F", "H"].forEach((c) => (cell(c).numFmt = FMT_DESIMAL));
      ["G", "I", "J", "K", "L"].forEach((c) => (cell(c).numFmt = FMT_RIBUAN));
      cell("N").numFmt = "@";
      rr += 1;
    });

    gayaBaris(rr);
    wr.mergeCells(rr, 2, rr, 4);
    const sub = wr.getCell(`L${rr}`);
    sub.value = rumus(`SUM(L${awal}:L${rr - 1})`, g.subtotal);
    sub.font = fontT({ bold: true });
    sub.numFmt = FMT_RIBUAN;
    sub.alignment = { vertical: "middle", horizontal: "right" };
    selSubtotal.push(`L${rr}`);
    rr += 1;
  });

  // JUMLAH
  const rJumlah = rr;
  for (let c = 1; c <= 15; c++) {
    const cell = wr.getCell(rJumlah, c);
    cell.font = fontT({ bold: true });
    cell.border = BORDER_TIPIS;
    cell.alignment = { vertical: "middle", horizontal: "center" };
  }
  wr.mergeCells(rJumlah, 1, rJumlah, 11);
  wr.getCell(rJumlah, 1).value = "JUMLAH";
  const selJumlah = wr.getCell(`L${rJumlah}`);
  selJumlah.value = rumus(selSubtotal.length ? selSubtotal.join("+") : "0", grandTotal);
  selJumlah.numFmt = FMT_JUMLAH;
  selJumlah.alignment = { vertical: "middle", horizontal: "right" };
  wr.getRow(rJumlah).height = 18;

  // TERBILANG (3 baris)
  const rT = rJumlah + 1;
  for (let row = rT; row <= rT + 2; row++) {
    for (let c = 1; c <= 15; c++) {
      const border = {};
      if (c === 1) border.left = TIPIS;
      if (c === 15) border.right = TIPIS;
      if (row === rT) border.top = TIPIS;
      if (row === rT + 2) border.bottom = TIPIS;
      wr.getCell(row, c).border = border;
    }
  }
  wr.mergeCells(rT, 1, rT + 2, 3);
  wr.mergeCells(rT, 4, rT + 2, 15);
  // Sebagian aplikasi hanya membaca border sel kiri-atas area gabungan.
  wr.getCell(rT, 1).border = { left: TIPIS, top: TIPIS, bottom: TIPIS };
  wr.getCell(rT, 4).border = { right: TIPIS, top: TIPIS, bottom: TIPIS };
  wr.getCell(rT, 1).value = "  Terbilang   : ";
  wr.getCell(rT, 1).font = fontT({ italic: true });
  wr.getCell(rT, 1).alignment = { vertical: "middle" };
  wr.getCell(rT, 4).value = convertTerbilang(grandTotal);
  wr.getCell(rT, 4).font = fontT({ bold: true, italic: true });
  wr.getCell(rT, 4).alignment = { vertical: "middle", horizontal: "left", wrapText: true };

  // TANDA TANGAN
  const kota =
    pengaturan.kota.charAt(0).toUpperCase() + pengaturan.kota.slice(1).toLowerCase();
  const rTtd = rT + 6;
  wr.getCell(`E${rTtd}`).value = `${kota}, ${tanggalPanjang(tanggalCetak)}`;
  wr.getCell(`E${rTtd}`).font = fontT();
  [
    ["E", pengaturan.ttdPersonaliaJabatan, pengaturan.ttdPersonaliaNama],
    ["H", pengaturan.ttdLogistikJabatan, pengaturan.ttdLogistikNama],
    ["K", pengaturan.ttdKepalaJabatan, pengaturan.ttdKepalaNama],
    ["N", pengaturan.ttdManajerJabatan, pengaturan.ttdManajerNama],
  ]
    .filter(([, jabatan, nama]) => jabatan || nama)
    .forEach(([col, jabatan, nama]) => {
      const atas = wr.getCell(`${col}${rTtd + 1}`);
      atas.value = jabatan ? `${jabatan},` : "";
      atas.font = fontT();
      const bawah = wr.getCell(`${col}${rTtd + 6}`);
      bawah.value = nama || "";
      bawah.font = fontT({ bold: true, underline: true });
    });

  [4.7, 1.7, 16.4, 2.7, 12, 8.7, 10.7, 9.1, 10.7, 8.3, 10.7, 13.1, 7.9, 17.4, 18.1].forEach(
    (w, i) => (wr.getColumn(i + 1).width = w),
  );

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
