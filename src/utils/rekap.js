// Logika inti rekap opname: parsing teks PDF, hitung lembur & uang makan.
// Modul ini murni (tanpa React / DOM) agar bisa diuji dengan `npm test`.

import { DEFAULT_PENGATURAN } from "./pengaturan.js";
import { findPekerja, normalizeNama } from "./pekerja.js";

// ---------------------------------------------------------------------------
// Tanggal & jam
// ---------------------------------------------------------------------------

export const parseDate = (str) => {
  const [d, m, y] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const formatDate = (date) => {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${d}-${m}-${date.getFullYear()}`;
};

export const sortTanggal = (list) =>
  [...list].sort((a, b) => parseDate(a) - parseDate(b));

const JAM_REGEX = /^(\d{1,2})[:.](\d{2})$/;

export const parseJam = (str) => {
  const m = JAM_REGEX.exec(String(str || "").trim());
  if (!m) return null;
  const jam = Number(m[1]);
  const menit = Number(m[2]);
  if (jam > 23 || menit > 59) return null;
  return { jam, menit };
};

const formatJam = ({ jam, menit }) =>
  `${String(jam).padStart(2, "0")}:${String(menit).padStart(2, "0")}`;

// ---------------------------------------------------------------------------
// Parsing token teks PDF
// ---------------------------------------------------------------------------

const TGL_PENUH = /^(\d{2})[-/](\d{2})[-/](\d{4})$/; // "01-12-2026"
const TGL_AWAL = /^(\d{2})[-/](\d{2})[-/]$/; // "01-12-" + token "2026"
const TAHUN = /^\d{4}$/;

// Mengembalikan { tanggal, panjang } jika token di posisi i adalah awal tanggal.
export const bacaTanggal = (tokens, i) => {
  const t = tokens[i];
  if (!t) return null;
  let m = TGL_PENUH.exec(t);
  if (m) return { tanggal: `${m[1]}-${m[2]}-${m[3]}`, panjang: 1 };
  m = TGL_AWAL.exec(t);
  if (m && TAHUN.test(tokens[i + 1] || "")) {
    return { tanggal: `${m[1]}-${m[2]}-${tokens[i + 1]}`, panjang: 2 };
  }
  return null;
};

const MAKS_TOKEN_PER_BARIS = 12;
const KOSONG = "-";

// Mengubah daftar token teks menjadi daftar kejadian.
// Laporan presensi berkolom: Tanggal | Nama | Jabatan | Shift | Masuk | Pulang |
// Supervisor | List Pekerjaan. Kolom jam yang kosong ditulis "-".
// Hanya 2 "slot" jam pertama yang dibaca (Masuk & Pulang), supaya teks jam di
// kolom List Pekerjaan tidak ikut terbaca.
export const extractEvents = (tokens) => {
  const events = [];
  for (let i = 0; i < tokens.length; i++) {
    const tgl = bacaTanggal(tokens, i);
    if (!tgl) continue;

    const nama = tokens[i + tgl.panjang];
    if (!nama || parseJam(nama) || bacaTanggal(tokens, i + tgl.panjang)) {
      continue; // baris tanpa nama yang valid
    }

    const slot = [];
    const mulai = i + tgl.panjang + 1;
    for (let j = mulai; j < mulai + MAKS_TOKEN_PER_BARIS && slot.length < 2; j++) {
      if (j >= tokens.length || bacaTanggal(tokens, j)) break;
      const parsed = parseJam(tokens[j]);
      if (parsed) {
        slot.push(formatJam(parsed));
      } else if (
        tokens[j] === KOSONG &&
        (parseJam(tokens[j - 1]) || parseJam(tokens[j + 1]))
      ) {
        // "-" yang bersebelahan dengan jam = kolom Masuk/Pulang yang kosong
        slot.push(KOSONG);
      }
    }

    const jam = slot.filter((s) => s !== KOSONG);
    const event = { tanggal: tgl.tanggal, nama: nama.trim(), jam };
    if (slot.length === 2) {
      // Posisi kolom diketahui pasti
      event.jamMasuk = slot[0] === KOSONG ? "" : slot[0];
      event.jamPulang = slot[1] === KOSONG ? "" : slot[1];
    }
    events.push(event);
  }
  return events;
};

// ---------------------------------------------------------------------------
// Aturan bisnis
// ---------------------------------------------------------------------------

// Menentukan jam masuk & pulang dari semua scan di satu hari.
export const tentukanMasukPulang = (
  jamList,
  batasScanMasuk = DEFAULT_PENGATURAN.batasScanMasuk,
) => {
  const unik = jamList.filter((j, idx) => jamList.indexOf(j) === idx);
  if (unik.length === 0) return { jamMasuk: "", jamPulang: "" };
  if (unik.length === 1) {
    const { jam } = parseJam(unik[0]);
    return jam < batasScanMasuk
      ? { jamMasuk: unik[0], jamPulang: "" }
      : { jamMasuk: "", jamPulang: unik[0] };
  }
  return { jamMasuk: unik[0], jamPulang: unik[unik.length - 1] };
};

// Tabel lembur berdasarkan jam pulang (shift pagi/siang).
// Menit :55-:59 dibulatkan ke jam berikutnya.
export const hitungLembur = (
  jamMasuk,
  jamPulang,
  batasShiftMalam = DEFAULT_PENGATURAN.batasShiftMalam,
) => {
  const pulang = parseJam(jamPulang);
  if (!pulang) return { L: 0, perluCek: false };

  const masuk = parseJam(jamMasuk);
  if (masuk && masuk.jam >= batasShiftMalam) {
    // Aturan lembur shift malam belum ditentukan: isi manual.
    return { L: 0, perluCek: true };
  }

  let jP = pulang.jam;
  if (pulang.menit >= 55) jP = (jP + 1) % 24;

  const lewatTengahMalam = masuk !== null && jP < masuk.jam;

  let L = 0;
  if (!lewatTengahMalam) {
    if (jP === 17) L = 1;
    else if (jP === 18 || jP === 19) L = 2;
    else if (jP >= 20 && jP <= 23) L = jP - 17;
  } else {
    if (jP <= 1) L = 7;
    else if (jP <= 5) L = jP + 6;
    else L = 12;
  }
  return { L, perluCek: false };
};

// Hari kerja (H) dari jam efektif. Jam kerja reguler 08:00-16:00 dengan
// istirahat 12:00-13:00 (7 jam efektif). >= 7 jam = 1, >= 4 jam = 0,5,
// kurang dari 4 jam = 0. Masuk sampai 08:00 + toleransi dianggap 08:00.
// Jam pulang menit :55-:59 dibulatkan ke jam berikutnya (sama dengan lembur).
const MULAI_KERJA = 8 * 60;
const SELESAI_KERJA = 16 * 60;
const MULAI_ISTIRAHAT = 12 * 60;
const SELESAI_ISTIRAHAT = 13 * 60;
export const JAM_EFEKTIF_PENUH = 7 * 60;
export const JAM_EFEKTIF_SETENGAH = 4 * 60;

// Menit kerja efektif, atau null jika tidak bisa dihitung otomatis
// (scan tidak lengkap, shift malam, atau pulang lewat tengah malam).
export const hitungJamEfektif = (jamMasuk, jamPulang, pengaturan = DEFAULT_PENGATURAN) => {
  const masuk = parseJam(jamMasuk);
  const pulang = parseJam(jamPulang);
  if (!masuk || !pulang) return null;
  if (masuk.jam >= pengaturan.batasShiftMalam) return null;
  const mMasuk = masuk.jam * 60 + masuk.menit;
  let mPulang = pulang.jam * 60 + pulang.menit;
  if (pulang.menit >= 55) mPulang = (pulang.jam + 1) * 60;
  if (mPulang < mMasuk) return null; // lewat tengah malam = sudah penuh
  const toleransi = Number(pengaturan.toleransiTerlambat) || 0;
  const mulai = mMasuk <= MULAI_KERJA + toleransi ? MULAI_KERJA : mMasuk;
  const selesai = Math.min(mPulang, SELESAI_KERJA);
  if (selesai <= mulai) return 0;
  const istirahat = Math.max(
    0,
    Math.min(selesai, SELESAI_ISTIRAHAT) - Math.max(mulai, MULAI_ISTIRAHAT),
  );
  return selesai - mulai - istirahat;
};

export const hitungHariKerja = (jamMasuk, jamPulang, pengaturan = DEFAULT_PENGATURAN) => {
  const efektif = hitungJamEfektif(jamMasuk, jamPulang, pengaturan);
  if (efektif === null || efektif >= JAM_EFEKTIF_PENUH) return 1;
  if (efektif >= JAM_EFEKTIF_SETENGAH) return 0.5;
  return 0;
};

export const hitungUM = (L, hakUM) => {
  if (!hakUM) return 0;
  if (L >= 12) return 3;
  if (L >= 7) return 2;
  if (L >= 4) return 1;
  return 0;
};

export const STATUS = {
  LENGKAP: "lengkap",
  TANPA_PULANG: "tanpaPulang",
  TANPA_MASUK: "tanpaMasuk",
  SHIFT_MALAM: "shiftMalam",
  TANPA_SCAN: "tanpaScan",
  // Scan aplikasi tidak lengkap, sudah dilengkapi dari kartu Amano.
  KARTU_AMANO: "kartuAmano",
};

export const LABEL_STATUS = {
  [STATUS.TANPA_PULANG]: "Tidak ada scan pulang",
  [STATUS.TANPA_MASUK]: "Tidak ada scan masuk",
  [STATUS.TANPA_SCAN]: "Tidak ada scan masuk & pulang",
  [STATUS.SHIFT_MALAM]: "Shift malam: lembur diisi manual",
  [STATUS.KARTU_AMANO]: "Dilengkapi dari kartu Amano",
};

// Status asli hasil baca PDF (sebelum dilengkapi kartu Amano).
export const statusAsal = (hari) =>
  hari?.statusPdf !== undefined ? hari.statusPdf : hari?.status || "";

// Keterangan kolom "Absen" di Berita Acara.
export const keteranganAbsen = (status) => {
  if (status === STATUS.TANPA_PULANG) return "Pulang";
  if (status === STATUS.TANPA_MASUK) return "Masuk";
  return "Masuk & Pulang";
};

// ---------------------------------------------------------------------------
// Rekap
// ---------------------------------------------------------------------------

// Menentukan jam masuk & pulang satu hari dari satu/lebih baris PDF.
// Baris yang kolomnya pasti (ada 2 slot) diutamakan; selain itu ditebak dari jam.
export const gabungBaris = (
  baris,
  batasScanMasuk = DEFAULT_PENGATURAN.batasScanMasuk,
) => {
  let jamMasuk = "";
  let jamPulang = "";
  const sisa = [];
  for (const b of baris) {
    if (b.jamMasuk !== undefined) {
      if (b.jamMasuk && !jamMasuk) jamMasuk = b.jamMasuk;
      if (b.jamPulang) jamPulang = b.jamPulang;
    } else {
      sisa.push(...b.jam);
    }
  }
  if (sisa.length > 0) {
    const tebak = tentukanMasukPulang(
      [jamMasuk, ...sisa, jamPulang].filter(Boolean),
      batasScanMasuk,
    );
    jamMasuk = tebak.jamMasuk;
    jamPulang = tebak.jamPulang;
  }
  return { jamMasuk, jamPulang };
};

const lengkapiRentangTanggal = (tanggalSet) => {
  const sorted = sortTanggal(Array.from(tanggalSet));
  if (sorted.length < 2) return sorted;
  const hasil = [];
  const akhir = parseDate(sorted[sorted.length - 1]);
  for (let d = parseDate(sorted[0]); d <= akhir; d.setDate(d.getDate() + 1)) {
    hasil.push(formatDate(d));
  }
  return hasil;
};

export const buildRekap = (tokens, pengaturan = DEFAULT_PENGATURAN) => {
  const events = extractEvents(tokens);

  // Gabungkan baris dengan nama & tanggal yang sama (mis. terpotong antar halaman).
  const perPekerja = new Map();
  for (const ev of events) {
    const key = normalizeNama(ev.nama);
    if (!perPekerja.has(key)) {
      perPekerja.set(key, { nama: ev.nama, hari: new Map() });
    }
    const hari = perPekerja.get(key).hari;
    hari.set(ev.tanggal, [...(hari.get(ev.tanggal) || []), ev]);
  }

  const tanggalList = lengkapiRentangTanggal(new Set(events.map((e) => e.tanggal)));

  const rekapData = Array.from(perPekerja.values()).map(({ nama, hari }) => {
    const absen = {};
    tanggalList.forEach((t) => {
      absen[t] = { H: 0, L: 0, jamMasuk: "", jamPulang: "", status: "" };
    });
    const tglBermasalah = [];

    for (const [tanggal, baris] of hari) {
      const { jamMasuk, jamPulang } = gabungBaris(
        baris,
        pengaturan.batasScanMasuk,
      );
      const { L, perluCek } = hitungLembur(
        jamMasuk,
        jamPulang,
        pengaturan.batasShiftMalam,
      );

      let status = STATUS.LENGKAP;
      if (!jamMasuk && !jamPulang) status = STATUS.TANPA_SCAN;
      else if (perluCek) status = STATUS.SHIFT_MALAM;
      else if (jamMasuk && !jamPulang) status = STATUS.TANPA_PULANG;
      else if (!jamMasuk && jamPulang) status = STATUS.TANPA_MASUK;

      if (
        status === STATUS.TANPA_PULANG ||
        status === STATUS.TANPA_MASUK ||
        status === STATUS.TANPA_SCAN
      ) {
        tglBermasalah.push(tanggal);
      }
      const H = hitungHariKerja(jamMasuk, jamPulang, pengaturan);
      absen[tanggal] = { H, L: H === 0 ? 0 : L, jamMasuk, jamPulang, status };
    }

    return { nama, absen, tglBermasalah: sortTanggal(tglBermasalah) };
  });

  const tidakPulang = rekapData.reduce(
    (n, p) =>
      n +
      Object.values(p.absen).filter(
        (a) => a.status === STATUS.TANPA_PULANG || a.status === STATUS.TANPA_SCAN,
      ).length,
    0,
  );
  const ringkasan = {
    totalPresensi: events.length,
    tidakAbsenPulang: tidakPulang,
    jumlahHari: new Set(events.map((e) => e.tanggal)).size,
  };

  return { tanggalList, rekapData, ringkasan, header: parseHeader(tokens) };
};

// Mengubah satu sel H/L. Tidak mengubah daftar tanggal bermasalah.
export const applyEdit = (pekerja, tanggal, field, value) => {
  const lama = pekerja.absen[tanggal] || { H: 0, L: 0 };
  let num = Number(value);
  if (!Number.isFinite(num) || num < 0) num = 0;

  let { H, L } = lama;
  if (field === "H") {
    H = Math.min(num, 1);
    if (H === 0) L = 0; // tidak hadir = tidak ada lembur & UM
  } else if (field === "L") {
    L = Math.min(num, 24);
    if (L > 0 && H === 0) H = 1;
  }

  // Simpan nilai hasil PDF agar editan bisa ditandai (dan dibatalkan).
  const asli = lama.asli || { H: lama.H || 0, L: lama.L || 0 };
  const diedit = H !== asli.H || L !== asli.L;

  return {
    ...pekerja,
    absen: { ...pekerja.absen, [tanggal]: { ...lama, H, L, asli, diedit } },
  };
};

// Peringatan lembur berlebih: hari dengan L > batas, dan rangkaian terpanjang
// hari kerja berturut-turut yang melebihi batas (hari tidak masuk dilewati).
export const cekLemburBerlebih = (pekerja, tanggalList, batasHarian, batasBeruntun) => {
  const hariMelebihi = [];
  let beruntun = 0;
  let beruntunMaks = 0;
  for (const t of tanggalList) {
    const hari = pekerja.absen[t];
    if (!hari || !hari.H) continue;
    if ((hari.L || 0) > batasHarian) {
      hariMelebihi.push(t);
      beruntun += 1;
      beruntunMaks = Math.max(beruntunMaks, beruntun);
    } else {
      beruntun = 0;
    }
  }
  return {
    hariMelebihi,
    beruntunMaks,
    peringatanBeruntun: batasBeruntun > 0 && beruntunMaks >= batasBeruntun,
  };
};

export const hitungTotal = (pekerja, tanggalList, hakUM) => {
  let H = 0;
  let L = 0;
  let UM = 0;
  tanggalList.forEach((t) => {
    const hari = pekerja.absen[t];
    if (!hari) return;
    H += hari.H || 0;
    L += hari.L || 0;
    UM += hitungUM(hari.L || 0, hakUM);
  });
  return { H, L, UM };
};

// ---------------------------------------------------------------------------
// Ringkasan di header laporan PDF (untuk validasi hasil baca)
// ---------------------------------------------------------------------------

const nilaiLabel = (tokens, label) => {
  const lower = label.toLowerCase();
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.toLowerCase() === lower) {
      const next = tokens[i + 1] || "";
      if (next.startsWith(":")) return next.slice(1).trim();
    } else if (t.toLowerCase().startsWith(lower + ":") || t.toLowerCase().startsWith(lower + " :")) {
      return t.slice(t.indexOf(":") + 1).trim();
    }
  }
  return null;
};

const angka = (v) => {
  if (v === null) return null;
  const n = Number(String(v).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && String(v).match(/\d/) ? n : null;
};

export const parseHeader = (tokens) => ({
  periode: nilaiLabel(tokens, "Periode"),
  proyek: nilaiLabel(tokens, "Proyek"),
  totalPresensi: angka(nilaiLabel(tokens, "Total Presensi")),
  tidakAbsenPulang: angka(nilaiLabel(tokens, "Tidak Absen Pulang")),
  jumlahHari: angka(nilaiLabel(tokens, "Jumlah Hari")),
});

// Bandingkan ringkasan header PDF dengan hasil baca aplikasi.
export const bandingkanHeader = (header, ringkasan) => {
  const cek = [
    ["Total presensi", "totalPresensi"],
    ["Tidak absen pulang", "tidakAbsenPulang"],
    ["Jumlah hari", "jumlahHari"],
  ]
    .filter(([, key]) => header?.[key] !== null && header?.[key] !== undefined)
    .map(([label, key]) => ({
      label,
      pdf: header[key],
      aplikasi: ringkasan[key],
      cocok: header[key] === ringkasan[key],
    }));
  return { tersedia: cek.length > 0, semuaCocok: cek.every((c) => c.cocok), cek };
};

// ---------------------------------------------------------------------------
// Kartu Amano (absen manual saat aplikasi error / HP bermasalah)
// ---------------------------------------------------------------------------

// Jam tulisan tangan di kartu: "18:00", "18.00", "18,00", "1800", "8:00",
// dan "24.10" (= 00:10 lewat tengah malam). Kosong -> "". Tidak valid -> null.
export const parseJamKartu = (input) => {
  const t = String(input ?? "").trim();
  if (t === "") return "";
  let m = /^(\d{1,2})[:.,](\d{2})$/.exec(t) || /^(\d{1,2})(\d{2})$/.exec(t);
  if (!m) m = /^(\d{1,2})$/.exec(t) ? [t, t, "00"] : null;
  if (!m) return null;
  let jam = Number(m[1]);
  const menit = Number(m[2]);
  if (menit > 59 || jam > 24 || (jam === 24 && menit > 59)) return null;
  if (jam === 24) jam = 0;
  return formatJam({ jam, menit });
};

// Menerapkan jam dari kartu Amano ke satu hari. Jam dari aplikasi (PDF) tetap
// diutamakan; kartu hanya mengisi yang kosong. masuk & pulang kosong = hapus.
export const applyAmano = (
  pekerja,
  tanggal,
  { masuk = "", pulang = "", catatan = "" },
  pengaturan = DEFAULT_PENGATURAN,
) => {
  const lama = pekerja.absen[tanggal] || { H: 0, L: 0, jamMasuk: "", jamPulang: "", status: "" };
  const statusPdf = statusAsal(lama);
  const kartuMasuk = parseJamKartu(masuk) || "";
  const kartuPulang = parseJamKartu(pulang) || "";
  const pdfMasuk = lama.jamMasuk || "";
  const pdfPulang = lama.jamPulang || "";

  let hari;
  let tglBermasalah = [...pekerja.tglBermasalah];

  if (!kartuMasuk && !kartuPulang) {
    // Hapus data kartu: kembali ke hasil PDF.
    const { L, perluCek } = hitungLembur(pdfMasuk, pdfPulang, pengaturan.batasShiftMalam);
    hari = {
      H: statusPdf ? hitungHariKerja(pdfMasuk, pdfPulang, pengaturan) : 0,
      L: statusPdf && !perluCek ? L : 0,
      jamMasuk: pdfMasuk,
      jamPulang: pdfPulang,
      status: statusPdf,
    };
    if (!statusPdf) tglBermasalah = tglBermasalah.filter((t) => t !== tanggal);
  } else {
    const efMasuk = pdfMasuk || kartuMasuk;
    const efPulang = pdfPulang || kartuPulang;
    const { L, perluCek } = hitungLembur(efMasuk, efPulang, pengaturan.batasShiftMalam);
    hari = {
      H: hitungHariKerja(efMasuk, efPulang, pengaturan),
      L,
      jamMasuk: pdfMasuk,
      jamPulang: pdfPulang,
      status: perluCek ? STATUS.SHIFT_MALAM : STATUS.KARTU_AMANO,
      statusPdf,
      amano: { jamMasuk: kartuMasuk, jamPulang: kartuPulang, catatan: String(catatan || "").trim() },
    };
    // Hari yang dibackup kartu Amano tetap dibuatkan Berita Acara.
    if (!tglBermasalah.includes(tanggal)) tglBermasalah = sortTanggal([...tglBermasalah, tanggal]);
  }
  // Nilai hasil sumber absensi (PDF + kartu) menjadi acuan "asli" untuk tanda edit.
  hari.asli = { H: hari.H, L: hari.L };
  hari.diedit = false;
  if (lama.alasanBA) hari.alasanBA = lama.alasanBA;
  if (lama.dibuatBA) hari.dibuatBA = true;

  return { ...pekerja, tglBermasalah, absen: { ...pekerja.absen, [tanggal]: hari } };
};

// Tandai hari yang sudah dibuatkan Berita Acara beserta alasannya, agar ikut
// tersimpan di Riwayat. tanggalItems: [{ tanggal, alasan }]
export const terapkanAlasanBA = (absen, tanggalItems) => {
  const hasil = { ...absen };
  tanggalItems.forEach(({ tanggal, alasan }) => {
    const hari = { ...(hasil[tanggal] || { H: 0, L: 0 }) };
    const teks = String(alasan || "").trim();
    if (teks) hari.alasanBA = teks;
    else delete hari.alasanBA;
    hari.dibuatBA = true;
    hasil[tanggal] = hari;
  });
  return hasil;
};

// items: [{ nama, tanggalItems }] (hasil jendela Berita Acara)
export const simpanAlasanBA = (rekapData, items) => {
  const perNama = new Map(items.map((it) => [it.nama, it.tanggalItems]));
  return rekapData.map((p) =>
    perNama.has(p.nama) ? { ...p, absen: terapkanAlasanBA(p.absen, perNama.get(p.nama)) } : p,
  );
};

export const getHakUM = (pekerjaDB, nama) =>
  Boolean(findPekerja(pekerjaDB, nama)?.statusUM);
