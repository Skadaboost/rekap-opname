// Cek kepatuhan terhadap peraturan ketenagakerjaan. HANYA INFORMASI:
// modul ini tidak dipakai perhitungan upah, Excel, slip gaji, maupun Riwayat.
// Rumus perusahaan (tabel jam lembur, tarif lembur per jam, uang makan)
// tetap seperti yang ditetapkan; di sini hanya dibandingkan dengan ketentuan.
//
// Acuan: PP 35/2021 (waktu kerja, lembur, PKWT harian), PP 36/2021 jo.
// PP 51/2023 (upah harian), dan UU 27/2026 (Pelindungan Ketenagakerjaan).
import { parseDate } from "./rekap.js";
import { jenisHari, parseHariLibur } from "./kalender.js";
import { buatIndexPekerja, normalizeNama } from "./pekerja.js";

export const BATAS_LEMBUR_HARIAN = 4; // jam per hari kerja
export const BATAS_LEMBUR_MINGGUAN = 18; // jam per minggu (di luar hari istirahat/libur)
export const BATAS_HARI_HARIAN_LEPAS = 21; // hari kerja per bulan
export const BULAN_BERTURUT = 3;
export const LEMBUR_WAJIB_MAKAN = 4; // jam lembur yang mewajibkan makanan & minuman
const PEMBAGI_JAM = 173;

const hariKerjaDari = (pengaturan) => (Number(pengaturan?.hariKerjaSeminggu) === 5 ? 5 : 6);
// Upah sebulan = upah harian x 25 (6 hari kerja) atau x 21 (5 hari kerja).
export const faktorBulan = (hk) => (hk === 5 ? 21 : 25);
// Jam kerja normal per hari: 7 jam (6 hari kerja) atau 8 jam (5 hari kerja).
export const jamNormal = (hk) => (hk === 5 ? 8 : 7);
export const upahSejam = (upahHarian, hk) => ((Number(upahHarian) || 0) * faktorBulan(hk)) / PEMBAGI_JAM;

// Lembur di hari kerja: jam pertama 1,5x, jam berikutnya 2x upah sejam.
export const pengaliHariKerja = (L) => {
  const jam = Math.max(0, Number(L) || 0);
  return 1.5 * Math.min(jam, 1) + 2 * Math.max(0, jam - 1);
};

// Kerja di hari istirahat mingguan / libur resmi (seluruh jam dihitung lembur):
// 6 hari kerja: jam 1-7 2x, jam 8 3x, jam 9 dst 4x.
// 5 hari kerja: jam 1-8 2x, jam 9 3x, jam 10 dst 4x.
export const pengaliHariLibur = (jam, hk) => {
  const n = jamNormal(hk);
  const j = Math.max(0, Number(jam) || 0);
  return 2 * Math.min(j, n) + 3 * Math.min(Math.max(j - n, 0), 1) + 4 * Math.max(0, j - n - 1);
};

// Hari istirahat: Minggu, tanggal libur di Pengaturan, dan Sabtu bila 5 hari kerja.
export const hariIstirahat = (tgl, liburSet, hk) =>
  jenisHari(tgl, liburSet) !== "" || (hk === 5 && parseDate(tgl).getDay() === 6);

const formatTgl = (d) =>
  `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;

// Senin dari minggu tanggal tsb (dd-mm-yyyy), sebagai kunci minggu.
const seninDari = (tgl) => {
  const d = parseDate(tgl);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return formatTgl(d);
};

// Info per tanggal (hari istirahat, kunci minggu) dihitung sekali per periode.
const infoTanggal = (tanggalList, pengaturan) => {
  const hk = hariKerjaDari(pengaturan);
  const libur = parseHariLibur(pengaturan?.hariLibur);
  return new Map(tanggalList.map((t) => [t, { istirahat: hariIstirahat(t, libur, hk), minggu: seninDari(t) }]));
};

/**
 * Bandingkan satu pekerja dengan ketentuan. db = data Master pekerja.
 * dibayar = yang dibayar menurut rumus perusahaan untuk lembur + kerja di hari
 * istirahat; minimal = minimal menurut peraturan untuk bagian yang sama.
 */
export const cekPekerja = (pekerja, tanggalList, db, pengaturan, info = infoTanggal(tanggalList, pengaturan)) => {
  const hk = hariKerjaDari(pengaturan);
  const upahHarian = Number(db?.upahHarian) || 0;
  const tarif = Number(db?.upahLembur) || 0;
  const sejam = upahSejam(upahHarian, hk);
  const umk = Number(pengaturan?.umk) || 0;

  let dibayar = 0;
  let minimal = 0;
  let jamLembur = 0;
  const hariLebih = []; // { tanggal, L }
  const hariIstirahatKerja = [];
  const hariWajibMakan = [];
  const perMinggu = new Map();

  tanggalList.forEach((tgl) => {
    const h = pekerja.absen?.[tgl];
    const H = Number(h?.H) || 0;
    const L = Number(h?.L) || 0;
    if (!H && !L) return;
    jamLembur += L;
    if (L >= LEMBUR_WAJIB_MAKAN) hariWajibMakan.push(tgl);
    const { istirahat, minggu } = info.get(tgl);
    if (istirahat) {
      // Seluruh jam kerja di hari istirahat = lembur. Jam kerja diperkirakan
      // jam normal (bila hadir) + jam lembur dari tabel perusahaan.
      const jam = (H ? jamNormal(hk) : 0) + L;
      dibayar += H * upahHarian + L * tarif;
      minimal += pengaliHariLibur(jam, hk) * sejam;
      hariIstirahatKerja.push(tgl);
    } else {
      dibayar += L * tarif;
      minimal += pengaliHariKerja(L) * sejam;
      if (L > BATAS_LEMBUR_HARIAN) hariLebih.push({ tanggal: tgl, L });
      perMinggu.set(minggu, (perMinggu.get(minggu) || 0) + L);
    }
  });

  const mingguLebih = [...perMinggu]
    .filter(([, jam]) => jam > BATAS_LEMBUR_MINGGUAN)
    .map(([senin, jam]) => ({ senin, jam }));
  dibayar = Math.round(dibayar);
  minimal = Math.round(minimal);
  const upahBulan = upahHarian * faktorBulan(hk);

  return {
    nama: pekerja.nama,
    terdaftar: Boolean(db),
    upahHarian,
    tarif,
    upahSejam: Math.round(sejam),
    jamLembur,
    dibayar,
    minimal,
    selisih: upahHarian > 0 ? Math.max(0, minimal - dibayar) : 0,
    hariLebih,
    mingguLebih,
    hariIstirahatKerja,
    hariWajibMakan,
    upahBulan,
    diBawahUMK: umk > 0 && upahHarian > 0 && upahBulan < umk,
  };
};

const bulanDari = (tgl) => {
  const [, m, y] = tgl.split("-");
  return `${y}-${m}`;
};

// Tambahkan absen (hadir = H > 0) ke peta bulan -> Set(tanggal), mengganti
// data lama untuk tanggal yang sama. Mengubah perBulan secara langsung.
const tambahkanAbsen = (perBulan, daftarTgl, absen) => {
  daftarTgl.forEach((tgl) => {
    const bulan = bulanDari(tgl);
    if (!perBulan.has(bulan)) perBulan.set(bulan, new Set());
    if (Number(absen?.[tgl]?.H) > 0) perBulan.get(bulan).add(tgl);
    else perBulan.get(bulan).delete(tgl);
  });
};

// Hari hadir per bulan per pekerja dari Riwayat + rekap aktif (rekap aktif
// menggantikan Riwayat untuk tanggal yang sama).
// -> Map(namaNormal -> Map("yyyy-mm" -> Set(tgl)))
export const hariPerBulan = (riwayat, rekapData = [], tanggalList = []) => {
  const hasil = new Map();
  const isi = (nama, daftarTgl, absen) => {
    const key = normalizeNama(nama);
    if (!key || !absen) return;
    if (!hasil.has(key)) hasil.set(key, new Map());
    tambahkanAbsen(hasil.get(key), daftarTgl, absen);
  };
  // Riwayat lama dulu, yang baru menimpa; rekap aktif paling akhir.
  [...(riwayat || [])]
    .filter((r) => Array.isArray(r.tanggalList))
    .reverse()
    .forEach((r) => r.pekerja.forEach((p) => isi(p.nama, r.tanggalList, p.absen)));
  rekapData.forEach((p) => isi(p.nama, tanggalList, p.absen));
  return hasil;
};

// Riwayat satu pekerja + rekap aktifnya, tanpa mengubah data Riwayat.
const gabungRekap = (dariRiwayat, tanggalList, absen) => {
  const hasil = new Map([...(dariRiwayat || [])].map(([b, set]) => [b, new Set(set)]));
  tambahkanAbsen(hasil, tanggalList, absen);
  return hasil;
};

const urutBulan = (b) => {
  const [y, m] = b.split("-").map(Number);
  return y * 12 + m;
};

// Pekerja harian lepas: bila bekerja >= 21 hari/bulan selama 3 bulan
// berturut-turut, perjanjian kerja harian berubah menjadi PKWTT.
export const cekHarianLepas = (perBulanPekerja) => {
  const bulan = [...(perBulanPekerja || new Map())]
    .map(([b, set]) => ({ bulan: b, hari: set.size }))
    .sort((a, b) => urutBulan(a.bulan) - urutBulan(b.bulan));
  let berturut = 0;
  let maks = 0;
  let sebelum = null;
  bulan.forEach(({ bulan: b, hari }) => {
    if (hari >= BATAS_HARI_HARIAN_LEPAS) {
      berturut = sebelum !== null && urutBulan(b) === sebelum + 1 && berturut > 0 ? berturut + 1 : 1;
    } else berturut = 0;
    sebelum = urutBulan(b);
    maks = Math.max(maks, berturut);
  });
  const lewat = bulan.filter((b) => b.hari >= BATAS_HARI_HARIAN_LEPAS);
  return {
    bulan,
    lewat,
    berturutMaks: maks,
    status: maks >= BULAN_BERTURUT ? "berisiko" : lewat.length > 0 ? "perhatian" : "aman",
  };
};

const ringkas = (pekerja) => {
  const ringkasan = {
    hariLebih: pekerja.reduce((n, p) => n + p.hariLebih.length, 0),
    mingguLebih: pekerja.reduce((n, p) => n + p.mingguLebih.length, 0),
    kurangBayar: pekerja.filter((p) => p.selisih > 0).length,
    totalSelisih: pekerja.reduce((n, p) => n + p.selisih, 0),
    diBawahUMK: pekerja.filter((p) => p.diBawahUMK).length,
    harianLepasBerisiko: pekerja.filter((p) => p.harianLepas.status === "berisiko").length,
    harianLepasPerhatian: pekerja.filter((p) => p.harianLepas.status === "perhatian").length,
    wajibMakan: pekerja.reduce((n, p) => n + p.hariWajibMakan.length, 0),
    hariIstirahat: pekerja.reduce((n, p) => n + p.hariIstirahatKerja.length, 0),
  };
  const jumlahCatatan =
    ringkasan.hariLebih +
    ringkasan.mingguLebih +
    ringkasan.kurangBayar +
    ringkasan.diBawahUMK +
    ringkasan.harianLepasBerisiko +
    ringkasan.harianLepasPerhatian;
  return { ringkasan, jumlahCatatan };
};

/**
 * Penghitung kepatuhan dengan cache per pekerja: saat satu sel diedit, hanya
 * pekerja itu yang dihitung ulang. Cache dikosongkan bila periode, Master,
 * pengaturan, atau Riwayat berubah.
 */
export const buatPenghitungKepatuhan = () => {
  let konteks = [];
  let cache = new WeakMap();
  let dasarRiwayat = new Map();
  let info = new Map();
  let index = new Map();
  return ({ rekapData, tanggalList, pekerjaDB = [], pengaturan, riwayat = [] }) => {
    const baru = [tanggalList, pekerjaDB, pengaturan, riwayat];
    if (baru.some((v, i) => v !== konteks[i])) {
      if (riwayat !== konteks[3]) dasarRiwayat = hariPerBulan(riwayat);
      konteks = baru;
      cache = new WeakMap();
      info = infoTanggal(tanggalList, pengaturan);
      index = buatIndexPekerja(pekerjaDB);
    }
    const pekerja = rekapData.map((p) => {
      let hasil = cache.get(p);
      if (!hasil) {
        const key = normalizeNama(p.nama);
        hasil = {
          ...cekPekerja(p, tanggalList, index.get(key), pengaturan, info),
          harianLepas: cekHarianLepas(gabungRekap(dasarRiwayat.get(key), tanggalList, p.absen)),
        };
        cache.set(p, hasil);
      }
      return hasil;
    });
    return { hariKerja: hariKerjaDari(pengaturan), pekerja, ...ringkas(pekerja) };
  };
};

// Cek semua pekerja di rekap aktif (tanpa cache).
export const cekKepatuhan = (data) => buatPenghitungKepatuhan()(data);
