import { Fragment, useEffect, useRef, useState } from "react";
import { generateBeritaAcara, generateBeritaAcaraMassal } from "../utils/exportDoc";
import { findPekerja, getUnitKerja } from "../utils/pekerja";
import {
  STATUS,
  applyAmano,
  applyEdit,
  bandingkanHeader,
  cekLemburBerlebih,
  hitungTotal,
} from "../utils/rekap";
import { jenisHari, namaHari, parseHariLibur } from "../utils/kalender";
import { labelPeriode } from "../utils/sesi";
import { useFeedback } from "../utils/feedback";
import LangkahKerja from "./LangkahKerja";
import ModalBeritaAcara from "./ModalBeritaAcara";
import ModalKartuAmano from "./ModalKartuAmano";
import ModalPekerjaBaru from "./ModalPekerjaBaru";
import ModalPreviewRekap from "./ModalPreviewRekap";

const LABEL_STATUS = {
  [STATUS.TANPA_PULANG]: "Tidak ada scan pulang",
  [STATUS.TANPA_MASUK]: "Tidak ada scan masuk",
  [STATUS.TANPA_SCAN]: "Tidak ada scan masuk & pulang",
  [STATUS.SHIFT_MALAM]: "Shift malam: lembur diisi manual",
  [STATUS.KARTU_AMANO]: "Dilengkapi dari kartu Amano",
};

const infoHari = (hari, tgl, jenis) => {
  const baris = [`${namaHari(tgl)}, ${tgl}${jenis ? ` (${jenis})` : ""}`];
  if (!hari || !hari.status) baris.push("Tidak ada data presensi");
  else {
    baris.push(`Masuk ${hari.jamMasuk || "-"}`, `Pulang ${hari.jamPulang || "-"}`);
    if (LABEL_STATUS[hari.status]) baris.push(LABEL_STATUS[hari.status]);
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

const formatWaktu = (iso) =>
  iso
    ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";

// Lebar kolom total yang menempel di kanan tabel (px).
const W = { hari: 52, lembur: 60, um: 48, ba: 84 };
const KANAN = { ba: 0, um: W.ba, lembur: W.ba + W.um, hari: W.ba + W.um + W.lembur };

const TOMBOL_SEKUNDER =
  "rounded border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50";

function MenuCetak({ onBA, onSlip }) {
  const [buka, setBuka] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!buka) return;
    const tutup = (e) => !ref.current?.contains(e.target) && setBuka(false);
    document.addEventListener("mousedown", tutup);
    return () => document.removeEventListener("mousedown", tutup);
  }, [buka]);
  const pilih = (fn) => () => {
    setBuka(false);
    fn();
  };
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setBuka(!buka)} aria-expanded={buka} className={TOMBOL_SEKUNDER}>
        Cetak ▾
      </button>
      {buka && (
        <div role="menu" className="absolute left-0 z-30 mt-1 w-72 rounded-lg border bg-white py-1 shadow-lg">
          <button role="menuitem" onClick={pilih(onBA)} className="block w-full px-4 py-2 text-left hover:bg-gray-50">
            <span className="block text-sm font-semibold text-gray-800">Berita Acara</span>
            <span className="block text-xs text-gray-500">Semua pekerja yang absennya bermasalah, 1 file</span>
          </button>
          <button role="menuitem" onClick={pilih(onSlip)} className="block w-full px-4 py-2 text-left hover:bg-gray-50">
            <span className="block text-sm font-semibold text-gray-800">Slip Gaji</span>
            <span className="block text-xs text-gray-500">Semua pekerja, 2 slip per halaman</span>
          </button>
        </div>
      )}
    </div>
  );
}

const WARNA_TUGAS = {
  galat: "border-red-300 bg-red-50 text-red-900",
  peringatan: "border-amber-300 bg-amber-50 text-amber-900",
  info: "border-orange-200 bg-orange-50 text-orange-900",
};

export default function DataGrid({
  sesi,
  pekerjaDB,
  pengaturan,
  onRekapChange,
  onReset,
  onSimpanPekerja,
  onExported,
}) {
  const { tanggalList, rekapData } = sesi;
  const { konfirmasi, info, toast } = useFeedback();
  const [isExporting, setIsExporting] = useState(false);
  const [modal, setModal] = useState(null); // { judul, items }
  const [modalAmano, setModalAmano] = useState(false);
  const [modalPekerja, setModalPekerja] = useState(false);
  const [preview, setPreview] = useState(false);
  const [sel, setSel] = useState(null); // { nama, tgl } sel yang dipilih
  const [kartuBuka, setKartuBuka] = useState(null); // nama pekerja yang rinciannya dibuka (HP)

  const liburSet = parseHariLibur(pengaturan.hariLibur);
  const jenisPerTanggal = Object.fromEntries(tanggalList.map((t) => [t, jenisHari(t, liburSet)]));

  // Info master dihitung ulang setiap render, jadi perubahan Master Pekerja
  // (unit, hak UM, upah) langsung terlihat di tabel.
  const infoPekerja = (nama) => {
    const db = findPekerja(pekerjaDB, nama);
    return { db, unit: getUnitKerja(db, pengaturan.unitDefault), hakUM: Boolean(db?.statusUM) };
  };

  const belumTerdaftar = rekapData.filter((p) => !findPekerja(pekerjaDB, p.nama)).map((p) => p.nama);
  const upahKosong = rekapData
    .map((p) => findPekerja(pekerjaDB, p.nama))
    .filter((db) => db && (!Number(db.upahHarian) || !Number(db.upahLembur)));
  const jumlahPerluCek = rekapData.reduce(
    (n, p) => n + tanggalList.filter((t) => p.absen[t]?.status === STATUS.SHIFT_MALAM).length,
    0,
  );
  const cekLembur = Object.fromEntries(
    rekapData.map((p) => [
      p.nama,
      cekLemburBerlebih(p, tanggalList, pengaturan.batasLemburHarian, pengaturan.batasHariBeruntun),
    ]),
  );
  const lemburBeruntun = rekapData.filter((p) => cekLembur[p.nama].peringatanBeruntun);
  const belumAmano = rekapData.reduce(
    (n, p) =>
      n +
      p.tglBermasalah.filter((t) =>
        [STATUS.TANPA_PULANG, STATUS.TANPA_MASUK, STATUS.TANPA_SCAN].includes(p.absen[t]?.status),
      ).length,
    0,
  );
  const validasi = sesi.ringkasan ? bandingkanHeader(sesi.header, sesi.ringkasan) : null;

  const handleInputChange = (nama, tanggal, field, value) =>
    onRekapChange(rekapData.map((p) => (p.nama === nama ? applyEdit(p, tanggal, field, value) : p)));

  // --- Kartu Amano ---
  const handleSimpanAmano = (isian) => {
    let jumlah = 0;
    onRekapChange(
      rekapData.map((p) => {
        let hasil = p;
        Object.entries(isian[p.nama] || {}).forEach(([tgl, v]) => {
          const lama = p.absen[tgl]?.amano;
          const kosong = !String(v.masuk).trim() && !String(v.pulang).trim();
          if (kosong && !lama) return; // tidak ada yang diisi
          if (
            lama &&
            lama.jamMasuk === (v.masuk || "") &&
            lama.jamPulang === (v.pulang || "") &&
            lama.catatan === (v.catatan || "").trim()
          )
            return; // tidak berubah
          hasil = applyAmano(hasil, tgl, v, pengaturan);
          jumlah++;
        });
        return hasil;
      }),
    );
    setModalAmano(false);
    if (jumlah > 0) toast(`${jumlah} hari diperbarui dari kartu Amano.`);
  };

  // --- Data pekerja ---
  const barisPekerja = [
    ...belumTerdaftar.map((nama) => ({ nama })),
    ...upahKosong.map((db) => ({ nama: db.nama, db })),
  ];
  const handleSimpanPekerja = (daftar) => {
    onSimpanPekerja(daftar);
    setModalPekerja(false);
    toast(`Data ${daftar.length} pekerja disimpan ke Master.`);
  };

  // --- Berita Acara ---
  const bukaModalIndividu = (pekerja, unit) =>
    setModal({
      judul: `Berita Acara: ${pekerja.nama}`,
      items: [{ nama: pekerja.nama, unitKerja: unit, selectedTgl: [...pekerja.tglBermasalah] }],
    });

  const bukaModalMassal = () => {
    const items = rekapData
      .filter((p) => p.tglBermasalah.length > 0)
      .map((p) => ({ nama: p.nama, unitKerja: infoPekerja(p.nama).unit, selectedTgl: [...p.tglBermasalah] }));
    if (items.length === 0) {
      info({ judul: "Tidak ada absen bermasalah", pesan: "Tidak ada pekerja yang perlu dibuatkan Berita Acara." });
      return;
    }
    setModal({ judul: "Berita Acara Semua Pekerja (1 File)", items });
  };

  const handleCetak = (items, opsi) => {
    if (items.length === 1 && modal.items.length === 1) {
      const it = items[0];
      generateBeritaAcara(it.nama, it.unitKerja, it.tanggalItems, pengaturan, opsi);
    } else {
      const periode = labelPeriode(tanggalList).replace(" s.d. ", "_sd_");
      generateBeritaAcaraMassal(items, periode, pengaturan, opsi);
    }
    setModal(null);
    toast("Berita Acara dibuat.");
  };

  // --- Yang perlu diperiksa sebelum export ---
  const daftar = (list) =>
    list.slice(0, 10).join(", ") + (list.length > 10 ? `, dan ${list.length - 10} lainnya` : "");

  const tugas = [];
  if (validasi?.tersedia && !validasi.semuaCocok) {
    tugas.push({
      jenis: "galat",
      teks: "Hasil baca PDF TIDAK COCOK dengan ringkasan di header PDF. Periksa kembali, format laporan mungkin berubah.",
      detail: validasi.cek
        .filter((c) => !c.cocok)
        .map((c) => `${c.label}: PDF ${c.pdf} / aplikasi ${c.aplikasi}`)
        .join(" · "),
    });
  }
  if (barisPekerja.length > 0) {
    const bagian = [];
    if (belumTerdaftar.length) bagian.push(`${belumTerdaftar.length} pekerja belum ada di Master Pekerja`);
    if (upahKosong.length) bagian.push(`${upahKosong.length} pekerja upahnya masih 0`);
    tugas.push({
      jenis: "peringatan",
      teks: `${bagian.join(" dan ")} (upahnya dihitung Rp 0).`,
      detail: daftar(barisPekerja.map((b) => b.nama)),
      aksi: { label: "Isi Data Pekerja", onClick: () => setModalPekerja(true) },
    });
  }
  if (belumAmano > 0) {
    tugas.push({
      jenis: "peringatan",
      teks: `${belumAmano} hari absen bermasalah belum dilengkapi kartu Amano (lembur hari itu dihitung 0).`,
      aksi: { label: "Input Kartu Amano", onClick: () => setModalAmano(true) },
    });
  }
  if (jumlahPerluCek > 0) {
    tugas.push({
      jenis: "peringatan",
      teks: `${jumlahPerluCek} hari shift malam: isi lemburnya langsung di tabel (sel kuning).`,
    });
  }
  if (lemburBeruntun.length > 0) {
    tugas.push({
      jenis: "info",
      teks:
        `Lembur di atas ${pengaturan.batasLemburHarian} jam selama ${pengaturan.batasHariBeruntun} hari kerja ` +
        `berturut-turut atau lebih. Periksa kebenaran scan dan kondisi pekerja (K3).`,
      detail: lemburBeruntun.map((p) => `${p.nama} (${cekLembur[p.nama].beruntunMaks} hari)`).join(", "),
    });
  }
  const peringatan = tugas
    .filter((t) => t.jenis !== "info")
    .map((t) => (t.detail ? `${t.teks} ${t.detail}.` : t.teks));
  const siap = peringatan.length === 0;

  const konfirmasiPeringatan = () =>
    siap ||
    konfirmasi({
      judul: "Masih ada yang perlu diperiksa",
      pesan: peringatan.map((p) => `- ${p}`).join("\n") + "\n\nTetap lanjutkan?",
      ok: "Tetap Lanjutkan",
    });

  // Peringatan sudah terlihat di Preview Rekap Upah, jadi tidak perlu konfirmasi lagi.
  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const { generateExcel } = await import("../utils/exportExcel");
      await generateExcel(tanggalList, rekapData, pekerjaDB, pengaturan);
      onExported();
      setPreview(false);
      toast("File Excel dibuat dan disimpan ke Riwayat.");
    } catch (error) {
      console.error(error);
      toast("Gagal membuat file Excel: " + (error?.message || error), "galat");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSlipGaji = async () => {
    if (!(await konfirmasiPeringatan())) return;
    const { generateSlipGaji } = await import("../utils/exportSlip");
    generateSlipGaji(tanggalList, rekapData, pekerjaDB, pengaturan);
    toast("Slip gaji dibuat.");
  };

  if (rekapData.length === 0) {
    return (
      <div className="mb-8 rounded-lg border-t-4 border-red-500 bg-white p-6 shadow-md">
        <h2 className="mb-2 text-xl font-bold text-gray-800">Data presensi tidak ditemukan</h2>
        <p className="mb-4 text-sm text-gray-600">
          Tidak ada baris dengan format tanggal (dd-mm-yyyy) diikuti nama pekerja di PDF ini. Pastikan
          file yang diunggah adalah laporan presensi yang benar.
        </p>
        <button onClick={onReset} className={TOMBOL_SEKUNDER}>
          Upload Ulang
        </button>
      </div>
    );
  }

  // --- Sel tabel ---
  const warnaSel = (pekerja, tgl) => {
    const hari = pekerja.absen[tgl];
    if (hari?.status === STATUS.KARTU_AMANO) return "bg-teal-100";
    if (pekerja.tglBermasalah.includes(tgl)) return "bg-red-100";
    if (hari?.status === STATUS.SHIFT_MALAM) return "bg-amber-100";
    if (jenisPerTanggal[tgl]) return "bg-gray-200";
    return "";
  };
  const kelasDiedit = (hari, f) =>
    hari?.diedit && hari.asli && (hari[f] || 0) !== hari.asli[f] ? "!text-purple-700 font-bold" : "";

  const inputSel = (pekerja, tgl, field, extra = "") => {
    const hari = pekerja.absen[tgl];
    const lembur = field === "L";
    const lebih = lembur && cekLembur[pekerja.nama].hariMelebihi.includes(tgl);
    return (
      <input
        type="number"
        min="0"
        max={lembur ? 24 : 1}
        step="0.5"
        inputMode="decimal"
        aria-label={`${lembur ? "Lembur" : "Hadir"} ${pekerja.nama} ${tgl}`}
        className={`h-8 w-8 border-0 bg-transparent p-0 text-center text-sm font-medium focus:ring-2 focus:ring-blue-500 ${
          lembur ? (lebih ? "font-bold text-orange-600" : "text-blue-700") : "text-gray-900"
        } ${kelasDiedit(hari, field)} ${extra}`}
        value={hari?.[field] ? hari[field] : ""}
        onFocus={() => setSel({ nama: pekerja.nama, tgl })}
        onChange={(e) => handleInputChange(pekerja.nama, tgl, field, e.target.value)}
      />
    );
  };

  const selPekerja = sel && rekapData.find((p) => p.nama === sel.nama);
  const stickyKanan = (key, extra = "") => ({
    className: `sticky z-10 ${extra}`,
    style: { right: KANAN[key], width: W[key], minWidth: W[key] },
  });

  const langkah2Beres = siap;
  const keteranganLangkah = {
    1: sesi.namaFile || "PDF terbaca",
    2: siap ? "Semua lengkap" : `${peringatan.length} hal perlu dicek`,
    3: sesi.diexport ? "Sudah di-export" : "Belum di-export",
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-800 md:text-2xl">Rekap {labelPeriode(tanggalList)}</h2>
          <p className="mt-0.5 text-xs text-gray-500">
            {rekapData.length} pekerja
            {sesi.namaFile && <> · {sesi.namaFile}</>}
            {sesi.diubah && <> · tersimpan otomatis {formatWaktu(sesi.diubah)}</>}
          </p>
        </div>
        <button onClick={onReset} className="self-start text-sm font-semibold text-gray-500 hover:text-gray-800 hover:underline">
          Tutup rekap / upload PDF lain
        </button>
      </div>

      <LangkahKerja
        aktif={langkah2Beres ? 3 : 2}
        selesai={[1, ...(langkah2Beres ? [2] : []), ...(sesi.diexport ? [3] : [])]}
        keterangan={keteranganLangkah}
      />

      {/* Yang perlu diperiksa */}
      <div className="space-y-2">
        {validasi?.tersedia && validasi.semuaCocok && (
          <p className="text-sm text-emerald-800">
            ✓ Hasil baca cocok dengan ringkasan PDF ({validasi.cek.map((c) => `${c.label} ${c.pdf}`).join(" · ")})
          </p>
        )}
        {sesi.header?.proyek && sesi.header.proyek.toLowerCase() !== pengaturan.namaProyek.toLowerCase() && (
          <p className="text-sm text-amber-800">
            Proyek di PDF ({sesi.header.proyek}) berbeda dengan Pengaturan ({pengaturan.namaProyek}).
          </p>
        )}
        {tugas.map((t, i) => (
          <div
            key={i}
            className={`flex flex-col gap-2 rounded border p-3 text-sm sm:flex-row sm:items-center sm:justify-between ${WARNA_TUGAS[t.jenis]}`}
          >
            <p>
              <b>{t.teks}</b>
              {t.detail && <span className="block text-xs opacity-80 sm:inline sm:ml-1">{t.detail}</span>}
            </p>
            {t.aksi && (
              <button
                onClick={t.aksi.onClick}
                className="shrink-0 rounded bg-white/80 px-3 py-1.5 text-xs font-bold shadow-sm ring-1 ring-current hover:bg-white"
              >
                {t.aksi.label} →
              </button>
            )}
          </div>
        ))}
        {siap && (
          <div className="rounded border border-emerald-300 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
            ✓ Semua data lengkap. Rekap siap di-export dan dicetak.
          </div>
        )}
      </div>

      {/* Aksi */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-3 shadow">
        <button onClick={() => setModalAmano(true)} className={TOMBOL_SEKUNDER}>
          Input Kartu Amano
          {belumAmano > 0 && (
            <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-xs font-bold text-white">{belumAmano}</span>
          )}
        </button>
        <MenuCetak onBA={bukaModalMassal} onSlip={handleSlipGaji} />
        <button
          onClick={() => setPreview(true)}
          className="w-full rounded bg-green-600 px-5 py-2 text-sm font-bold text-white shadow hover:bg-green-700 sm:ml-auto sm:w-auto"
        >
          Preview &amp; Export Excel
        </button>
      </div>

      {/* Legenda + info sel */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
          <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 border bg-red-100" /> Absen bermasalah</span>
          <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 border bg-teal-100" /> Kartu Amano</span>
          <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 border bg-amber-100" /> Shift malam</span>
          <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 border bg-gray-200" /> Minggu / libur</span>
          <span><span className="font-bold text-orange-600">oranye</span> = lembur &gt; {pengaturan.batasLemburHarian} jam</span>
          <span><span className="font-bold text-purple-700">ungu</span> = diedit manual</span>
          <span><span className="text-amber-600">⚠</span> = belum di Master</span>
        </div>
        <div className="hidden min-h-[2.25rem] items-center rounded border border-blue-100 bg-blue-50 px-3 py-1.5 text-sm text-blue-900 md:flex">
          {selPekerja ? (
            <span>
              <b>{selPekerja.nama}</b> ·{" "}
              {infoHari(selPekerja.absen[sel.tgl], sel.tgl, jenisPerTanggal[sel.tgl]).join(" · ")}
            </span>
          ) : (
            <span className="text-blue-700">Klik sel tanggal untuk melihat jam masuk &amp; pulang. Sel kosong = 0.</span>
          )}
        </div>
      </div>

      {/* Tabel (layar lebar) */}
      <div className="hidden overflow-x-auto rounded-lg border bg-white shadow md:block">
        <table className="min-w-full border-separate border-spacing-0 text-sm">
          <thead className="bg-gray-100">
            <tr>
              <th rowSpan={2} className="sticky left-0 z-20 w-44 min-w-[11rem] border-b border-r bg-gray-100 px-3 py-2 text-left font-bold text-gray-700">
                Nama Pekerja
              </th>
              {tanggalList.map((tgl) => (
                <th
                  colSpan={2}
                  key={tgl}
                  title={`${namaHari(tgl)}${jenisPerTanggal[tgl] === "libur" ? " (libur)" : ""}`}
                  className={`whitespace-nowrap border-b border-r px-2 py-1 text-center text-xs font-bold ${
                    jenisPerTanggal[tgl] ? "bg-gray-300 text-gray-600" : "text-gray-700"
                  }`}
                >
                  {tgl.substring(0, 5)}
                  <div className="text-[10px] font-medium">
                    {jenisPerTanggal[tgl] === "libur" ? "Libur" : namaHari(tgl).slice(0, 3)}
                  </div>
                </th>
              ))}
              <th
                colSpan={3}
                className="sticky z-20 border-b border-l-2 border-l-yellow-300 bg-yellow-100 px-2 py-1 text-center text-xs font-extrabold text-gray-900"
                style={{ right: KANAN.um }}
              >
                TOTAL
              </th>
              <th rowSpan={2} {...stickyKanan("ba", "border-b border-l bg-gray-100 px-1 text-center text-xs font-bold text-gray-700")}>
                Berita Acara
              </th>
            </tr>
            <tr>
              {tanggalList.map((tgl) => (
                <Fragment key={tgl + "sub"}>
                  <th className="border-b border-r px-1 py-1 text-center text-xs font-medium text-gray-600">H</th>
                  <th className="border-b border-r px-1 py-1 text-center text-xs font-medium text-blue-600">L</th>
                </Fragment>
              ))}
              <th {...stickyKanan("hari", "border-b border-l-2 border-l-yellow-300 bg-yellow-100 py-1 text-center text-xs font-bold")}>Hari</th>
              <th {...stickyKanan("lembur", "border-b bg-yellow-100 py-1 text-center text-xs font-bold")}>Lembur</th>
              <th {...stickyKanan("um", "border-b bg-yellow-100 py-1 text-center text-xs font-bold")}>UM</th>
            </tr>
          </thead>
          <tbody>
            {rekapData.map((pekerja) => {
              const { db, unit, hakUM } = infoPekerja(pekerja.nama);
              const total = hitungTotal(pekerja, tanggalList, hakUM);
              const dipilih = sel?.nama === pekerja.nama;
              return (
                <tr key={pekerja.nama} className="group">
                  <td
                    className={`sticky left-0 z-10 whitespace-nowrap border-b border-r px-3 py-1.5 font-semibold text-gray-900 ${dipilih ? "bg-blue-50" : "bg-white group-hover:bg-blue-50"}`}
                    title={db ? `Unit: ${unit}` : "Belum terdaftar di Master Pekerja"}
                  >
                    {pekerja.nama}
                    {!db && <span className="ml-1 text-amber-600" aria-label="belum di Master">⚠</span>}
                    <div className="text-[11px] font-normal text-gray-500">{db ? unit : "Belum di Master"}</div>
                  </td>
                  {tanggalList.map((tgl) => {
                    const warna = warnaSel(pekerja, tgl);
                    const aktif = dipilih && sel.tgl === tgl ? "ring-2 ring-inset ring-blue-400" : "";
                    return (
                      <Fragment key={tgl + "val"}>
                        <td className={`border-b border-r p-0 text-center ${warna} ${aktif}`}>{inputSel(pekerja, tgl, "H")}</td>
                        <td className={`border-b border-r p-0 text-center ${warna || "bg-blue-50/30"} ${aktif}`}>{inputSel(pekerja, tgl, "L")}</td>
                      </Fragment>
                    );
                  })}
                  <td {...stickyKanan("hari", "border-b border-l-2 border-l-yellow-300 bg-yellow-50 text-center font-bold")}>{total.H}</td>
                  <td {...stickyKanan("lembur", "border-b bg-yellow-50 text-center font-bold text-blue-700")}>{total.L}</td>
                  <td {...stickyKanan("um", "border-b bg-yellow-50 text-center font-bold text-green-700")}>{total.UM}</td>
                  <td {...stickyKanan("ba", "border-b border-l bg-white text-center")}>
                    <button
                      onClick={() => bukaModalIndividu(pekerja, unit)}
                      className={`rounded px-2 py-1 text-xs font-bold ${
                        pekerja.tglBermasalah.length > 0
                          ? "bg-red-100 text-red-700 hover:bg-red-200"
                          : "text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                      }`}
                      title={pekerja.tglBermasalah.length > 0 ? `${pekerja.tglBermasalah.length} tanggal bermasalah` : "Tidak ada absen bermasalah"}
                    >
                      Buat{pekerja.tglBermasalah.length > 0 ? ` (${pekerja.tglBermasalah.length})` : ""}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Kartu per pekerja (HP) */}
      <div className="space-y-2 md:hidden">
        {rekapData.map((pekerja) => {
          const { db, unit, hakUM } = infoPekerja(pekerja.nama);
          const total = hitungTotal(pekerja, tanggalList, hakUM);
          const buka = kartuBuka === pekerja.nama;
          return (
            <div key={pekerja.nama} className="rounded-lg bg-white shadow">
              <button
                onClick={() => setKartuBuka(buka ? null : pekerja.nama)}
                aria-expanded={buka}
                className="flex w-full items-center justify-between gap-3 p-4 text-left"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900">
                    {pekerja.nama} {!db && <span className="text-amber-600">⚠</span>}
                  </div>
                  <div className="text-xs text-gray-500">
                    {db ? unit : "Belum di Master"}
                    {pekerja.tglBermasalah.length > 0 && (
                      <span className="ml-2 font-semibold text-red-600">{pekerja.tglBermasalah.length} hari bermasalah</span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-3 text-center text-xs">
                  <div><div className="text-base font-bold">{total.H}</div>hari</div>
                  <div><div className="text-base font-bold text-blue-700">{total.L}</div>lembur</div>
                  <div><div className="text-base font-bold text-green-700">{total.UM}</div>UM</div>
                  <span className="self-center text-gray-400">{buka ? "▴" : "▾"}</span>
                </div>
              </button>
              {buka && (
                <div className="border-t px-4 pb-4">
                  <ul className="divide-y">
                    {tanggalList.map((tgl) => {
                      const hari = pekerja.absen[tgl];
                      const [judul, ...ket] = infoHari(hari, tgl, jenisPerTanggal[tgl]);
                      return (
                        <li key={tgl} className={`-mx-4 flex items-center gap-2 px-4 py-2 ${warnaSel(pekerja, tgl)}`}>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-gray-900">{judul}</div>
                            <div className="truncate text-xs text-gray-600">{ket.join(" · ")}</div>
                          </div>
                          <label className="flex items-center gap-1 text-xs text-gray-500">
                            H {inputSel(pekerja, tgl, "H", "rounded border bg-white/70")}
                          </label>
                          <label className="flex items-center gap-1 text-xs text-gray-500">
                            L {inputSel(pekerja, tgl, "L", "rounded border bg-white/70")}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  <button
                    onClick={() => bukaModalIndividu(pekerja, unit)}
                    className="mt-3 w-full rounded border border-red-300 bg-red-50 py-2 text-sm font-bold text-red-700"
                  >
                    Buat Berita Acara
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {preview && (
        <ModalPreviewRekap
          tanggalList={tanggalList}
          rekapData={rekapData}
          pekerjaDB={pekerjaDB}
          pengaturan={pengaturan}
          peringatan={peringatan}
          isExporting={isExporting}
          onClose={() => setPreview(false)}
          onExport={handleExportExcel}
        />
      )}

      {modalAmano && (
        <ModalKartuAmano
          rekapData={rekapData}
          tanggalList={tanggalList}
          pengaturan={pengaturan}
          onClose={() => setModalAmano(false)}
          onSimpan={handleSimpanAmano}
        />
      )}

      {modalPekerja && (
        <ModalPekerjaBaru
          baris={barisPekerja}
          unitDefault={pengaturan.unitDefault}
          onTutup={() => setModalPekerja(false)}
          onSimpan={handleSimpanPekerja}
        />
      )}

      {modal && (
        <ModalBeritaAcara
          judul={modal.judul}
          items={modal.items}
          tanggalList={tanggalList}
          rekapData={rekapData}
          onClose={() => setModal(null)}
          onCetak={handleCetak}
        />
      )}
    </section>
  );
}
