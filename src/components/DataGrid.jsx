import { Fragment, useState } from "react";
import {
  generateBeritaAcara,
  generateBeritaAcaraMassal,
} from "../utils/exportDoc";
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
import ModalBeritaAcara from "./ModalBeritaAcara";
import ModalKartuAmano from "./ModalKartuAmano";
import ModalPreviewRekap from "./ModalPreviewRekap";

const LABEL_STATUS = {
  [STATUS.TANPA_PULANG]: "Tidak ada scan pulang",
  [STATUS.TANPA_MASUK]: "Tidak ada scan masuk",
  [STATUS.TANPA_SCAN]: "Tidak ada scan masuk & pulang",
  [STATUS.SHIFT_MALAM]: "Shift malam: lembur diisi manual",
  [STATUS.KARTU_AMANO]: "Dilengkapi dari kartu Amano",
};

const tooltipHari = (hari, tgl, jenis) => {
  const baris = [`${namaHari(tgl)}, ${tgl}${jenis ? ` (${jenis})` : ""}`];
  if (!hari || !hari.status) baris.push("Tidak ada data presensi");
  else {
    baris.push(`Masuk: ${hari.jamMasuk || "-"}`, `Pulang: ${hari.jamPulang || "-"}`);
    if (LABEL_STATUS[hari.status]) baris.push(LABEL_STATUS[hari.status]);
    if (hari.amano) {
      baris.push(
        `Kartu Amano: masuk ${hari.amano.jamMasuk || "-"}, pulang ${hari.amano.jamPulang || "-"}` +
          (hari.amano.catatan ? ` (${hari.amano.catatan})` : ""),
      );
    }
  }
  if (hari?.diedit) baris.push(`Diedit manual (PDF: H ${hari.asli?.H}, L ${hari.asli?.L})`);
  return baris.join("\n");
};

const formatWaktu = (iso) =>
  iso
    ? new Date(iso).toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

export default function DataGrid({
  sesi,
  pekerjaDB,
  pengaturan,
  onRekapChange,
  onReset,
  onTambahPekerja,
  onExported,
}) {
  const { tanggalList, rekapData } = sesi;
  const [isExporting, setIsExporting] = useState(false);
  const [modal, setModal] = useState(null); // { judul, items }
  const [modalAmano, setModalAmano] = useState(false);
  const [preview, setPreview] = useState(false);

  const liburSet = parseHariLibur(pengaturan.hariLibur);
  const jenisPerTanggal = Object.fromEntries(
    tanggalList.map((t) => [t, jenisHari(t, liburSet)]),
  );

  // Info master dihitung ulang setiap render, jadi perubahan Master Pekerja
  // (unit, hak UM, upah) langsung terlihat di tabel.
  const infoPekerja = (nama) => {
    const db = findPekerja(pekerjaDB, nama);
    return { db, unit: getUnitKerja(db, pengaturan.unitDefault), hakUM: Boolean(db?.statusUM) };
  };

  const belumTerdaftar = rekapData.filter((p) => !findPekerja(pekerjaDB, p.nama)).map((p) => p.nama);
  const upahKosong = rekapData
    .filter((p) => {
      const db = findPekerja(pekerjaDB, p.nama);
      return db && (!Number(db.upahHarian) || !Number(db.upahLembur));
    })
    .map((p) => p.nama);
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

  const handleInputChange = (nama, tanggal, field, value) => {
    onRekapChange(
      rekapData.map((p) => (p.nama === nama ? applyEdit(p, tanggal, field, value) : p)),
    );
  };

  // --- Kartu Amano ---
  const handleSimpanAmano = (isian) => {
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
        });
        return hasil;
      }),
    );
    setModalAmano(false);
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
      .map((p) => ({
        nama: p.nama,
        unitKerja: infoPekerja(p.nama).unit,
        selectedTgl: [...p.tglBermasalah],
      }));
    if (items.length === 0) {
      alert("Tidak ada pekerja yang memiliki absensi bermasalah!");
      return;
    }
    setModal({ judul: "Berita Acara Massal (1 File)", items });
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
  };

  // --- Peringatan sebelum export ---
  const daftar = (list) =>
    list.slice(0, 10).join(", ") + (list.length > 10 ? `, dan ${list.length - 10} lainnya` : "");

  const peringatan = [];
  if (validasi?.tersedia && !validasi.semuaCocok) {
    peringatan.push("Hasil baca PDF TIDAK COCOK dengan ringkasan di header PDF.");
  }
  if (belumTerdaftar.length > 0) {
    peringatan.push(
      `${belumTerdaftar.length} pekerja belum terdaftar di Master Pekerja (upah dihitung Rp 0): ${daftar(belumTerdaftar)}.`,
    );
  }
  if (upahKosong.length > 0) {
    peringatan.push(`${upahKosong.length} pekerja upah harian/lemburnya masih 0: ${daftar(upahKosong)}.`);
  }
  if (belumAmano > 0) {
    peringatan.push(
      `${belumAmano} hari absen bermasalah belum dilengkapi kartu Amano (lembur hari itu dihitung 0).`,
    );
  }
  if (jumlahPerluCek > 0) {
    peringatan.push(`${jumlahPerluCek} hari shift malam belum tentu sudah diisi lemburnya.`);
  }

  const konfirmasiPeringatan = () =>
    peringatan.length === 0 ||
    window.confirm("PERHATIAN:\n\n- " + peringatan.join("\n- ") + "\n\nTetap lanjutkan?");

  // Peringatan sudah terlihat di Preview Rekap Upah, jadi tidak perlu konfirmasi lagi.
  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const { generateExcel } = await import("../utils/exportExcel");
      await generateExcel(tanggalList, rekapData, pekerjaDB, pengaturan);
      onExported();
      setPreview(false);
    } catch (error) {
      console.error(error);
      alert("Gagal membuat file Excel: " + (error?.message || error));
    } finally {
      setIsExporting(false);
    }
  };

  const handleSlipGaji = async () => {
    if (!konfirmasiPeringatan()) return;
    const { generateSlipGaji } = await import("../utils/exportSlip");
    generateSlipGaji(tanggalList, rekapData, pekerjaDB, pengaturan);
  };

  if (rekapData.length === 0) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-md mb-8 border-t-4 border-red-500">
        <h2 className="text-xl font-bold text-gray-800 mb-2">Data presensi tidak ditemukan</h2>
        <p className="text-sm text-gray-600 mb-4">
          Tidak ada baris dengan format tanggal (dd-mm-yyyy) diikuti nama pekerja di PDF ini.
          Pastikan file yang diunggah adalah laporan presensi yang benar.
        </p>
        <button
          onClick={onReset}
          className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 text-sm font-medium"
        >
          Upload Ulang
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white rounded-lg shadow-md mb-8 border-t-4 border-green-500 max-w-full overflow-hidden relative">
      <div className="flex flex-col lg:flex-row justify-between lg:items-center mb-4 gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Langkah 2: Preview &amp; Edit Rekap Opname</h2>
          <p className="text-xs text-gray-500 mt-1">
            Periode {labelPeriode(tanggalList)}
            {sesi.namaFile && <> · {sesi.namaFile}</>}
            {sesi.diubah && <> · tersimpan otomatis {formatWaktu(sesi.diubah)}</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={onReset}
            className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 text-sm font-medium"
          >
            Selesai / Upload Baru
          </button>
          <button
            onClick={() => setModalAmano(true)}
            className="px-4 py-2 bg-teal-600 text-white rounded hover:bg-teal-700 text-sm font-bold shadow"
          >
            Input Kartu Amano{belumAmano > 0 ? ` (${belumAmano})` : ""}
          </button>
          <button
            onClick={bukaModalMassal}
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm font-bold shadow"
          >
            Cetak Semua BA (1 File)
          </button>
          <button
            onClick={handleSlipGaji}
            className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 text-sm font-bold shadow"
          >
            Cetak Slip Gaji
          </button>
          <button
            onClick={() => setPreview(true)}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm font-bold shadow"
          >
            Preview &amp; Export Excel
          </button>
        </div>
      </div>

      {/* Validasi terhadap ringkasan di header PDF */}
      {validasi?.tersedia && (
        <div
          className={`mb-3 p-3 rounded border text-sm ${
            validasi.semuaCocok
              ? "border-green-300 bg-green-50 text-green-900"
              : "border-red-400 bg-red-50 text-red-900"
          }`}
        >
          <b>
            {validasi.semuaCocok
              ? "✓ Hasil baca cocok dengan ringkasan PDF"
              : "✗ Hasil baca TIDAK cocok dengan ringkasan PDF. Periksa kembali, format laporan mungkin berubah."}
          </b>
          <span className="ml-1">
            {validasi.cek
              .map((c) => `${c.label}: PDF ${c.pdf} / aplikasi ${c.aplikasi}${c.cocok ? "" : " ✗"}`)
              .join(" · ")}
          </span>
          {sesi.header?.proyek &&
            sesi.header.proyek.toLowerCase() !== pengaturan.namaProyek.toLowerCase() && (
              <p className="mt-1 text-amber-800">
                Proyek di PDF ({sesi.header.proyek}) berbeda dengan Pengaturan (
                {pengaturan.namaProyek}).
              </p>
            )}
        </div>
      )}

      {(belumTerdaftar.length > 0 || upahKosong.length > 0) && (
        <div className="mb-3 p-3 rounded border border-amber-300 bg-amber-50 text-sm text-amber-900 space-y-2">
          {belumTerdaftar.length > 0 && (
            <div className="flex flex-col md:flex-row md:items-center gap-2 justify-between">
              <p>
                <b>{belumTerdaftar.length} pekerja belum terdaftar</b> di Master Pekerja, upahnya
                dihitung Rp 0: {belumTerdaftar.join(", ")}.
              </p>
              <button
                onClick={() => onTambahPekerja(belumTerdaftar)}
                className="shrink-0 px-3 py-1.5 bg-amber-600 text-white rounded hover:bg-amber-700 text-xs font-bold shadow"
              >
                Tambahkan ke Master
              </button>
            </div>
          )}
          {upahKosong.length > 0 && (
            <p>
              <b>Upah masih 0</b> untuk: {upahKosong.join(", ")}. Lengkapi lewat tombol Edit di
              Master Pekerja.
            </p>
          )}
        </div>
      )}

      {lemburBeruntun.length > 0 && (
        <div className="mb-3 p-3 rounded border border-orange-300 bg-orange-50 text-sm text-orange-900">
          <b>Lembur berlebih:</b> lembur di atas {pengaturan.batasLemburHarian} jam selama{" "}
          {pengaturan.batasHariBeruntun} hari kerja berturut-turut atau lebih:{" "}
          {lemburBeruntun
            .map((p) => `${p.nama} (${cekLembur[p.nama].beruntunMaks} hari)`)
            .join(", ")}
          . Periksa kebenaran scan dan kondisi pekerja (K3).
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 bg-red-100 border" /> Absen bermasalah
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 bg-teal-100 border" /> Dilengkapi kartu Amano
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 bg-amber-100 border" /> Shift malam, isi lembur manual
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 bg-gray-200 border" /> Minggu / libur
        </span>
        <span>
          <span className="font-bold text-orange-600">oranye</span> = lembur &gt;{" "}
          {pengaturan.batasLemburHarian} jam
        </span>
        <span>
          <span className="font-bold text-purple-700">ungu</span> = diedit manual
        </span>
        <span>Arahkan kursor ke sel untuk melihat jam masuk/pulang.</span>
      </div>

      <div className="overflow-x-auto pb-4">
        <table className="min-w-full divide-y divide-gray-300 border">
          <thead className="bg-gray-100">
            <tr>
              <th
                rowSpan={2}
                className="px-4 py-2 border border-gray-300 font-bold text-gray-700 text-sm sticky left-0 bg-gray-100 z-10 w-48"
              >
                Nama Pekerja
              </th>
              {tanggalList.map((tgl) => (
                <th
                  colSpan={2}
                  key={tgl}
                  title={`${namaHari(tgl)}${jenisPerTanggal[tgl] === "libur" ? " (libur)" : ""}`}
                  className={`px-2 py-1 border border-gray-300 text-center text-xs font-bold whitespace-nowrap ${
                    jenisPerTanggal[tgl] ? "bg-gray-300 text-gray-600" : "text-gray-700"
                  }`}
                >
                  {tgl.substring(0, 5)}
                  {jenisPerTanggal[tgl] && (
                    <div className="text-[10px] font-medium">
                      {jenisPerTanggal[tgl] === "libur" ? "Libur" : "Minggu"}
                    </div>
                  )}
                </th>
              ))}
              <th
                colSpan={3}
                className="px-2 py-1 border border-gray-300 text-center text-sm font-extrabold text-gray-900 bg-yellow-100"
              >
                TOTAL
              </th>
              <th
                rowSpan={2}
                className="px-4 py-2 border border-gray-300 text-center text-sm font-extrabold text-white bg-red-600"
              >
                BERITA ACARA
              </th>
            </tr>
            <tr>
              {tanggalList.map((tgl) => (
                <Fragment key={tgl + "sub"}>
                  <th className="px-1 py-1 border border-gray-300 text-center text-xs text-gray-600 font-medium">
                    H
                  </th>
                  <th className="px-1 py-1 border border-gray-300 text-center text-xs text-blue-600 font-medium">
                    L
                  </th>
                </Fragment>
              ))}
              <th className="px-2 py-1 border border-gray-300 text-center text-xs font-bold text-gray-900 bg-yellow-100">
                Hari
              </th>
              <th className="px-2 py-1 border border-gray-300 text-center text-xs font-bold text-gray-900 bg-yellow-100">
                Lembur
              </th>
              <th className="px-2 py-1 border border-gray-300 text-center text-xs font-bold text-gray-900 bg-yellow-100">
                UM
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {rekapData.map((pekerja) => {
              const { db, unit, hakUM } = infoPekerja(pekerja.nama);
              const total = hitungTotal(pekerja, tanggalList, hakUM);
              const lemburLebih = cekLembur[pekerja.nama].hariMelebihi;

              return (
                <tr key={pekerja.nama} className="hover:bg-blue-50 transition-colors">
                  <td
                    className="px-4 py-2 border border-gray-300 text-sm font-semibold text-gray-900 sticky left-0 bg-white whitespace-nowrap"
                    title={db ? `Unit: ${unit}` : "Belum terdaftar di Master"}
                  >
                    {pekerja.nama}
                    {!db && (
                      <span className="ml-1 text-[10px] font-bold text-amber-700 bg-amber-100 px-1 rounded">
                        BELUM DI MASTER
                      </span>
                    )}
                  </td>
                  {tanggalList.map((tgl) => {
                    const hari = pekerja.absen[tgl];
                    const jenis = jenisPerTanggal[tgl];
                    let warna = "";
                    if (hari?.status === STATUS.KARTU_AMANO) warna = "bg-teal-100";
                    else if (pekerja.tglBermasalah.includes(tgl)) warna = "bg-red-100";
                    else if (hari?.status === STATUS.SHIFT_MALAM) warna = "bg-amber-100";
                    else if (jenis) warna = "bg-gray-200";
                    const diedit = (f) =>
                      hari?.diedit && hari.asli && (hari[f] || 0) !== hari.asli[f]
                        ? "!text-purple-700 font-bold"
                        : "";
                    const tip = tooltipHari(hari, tgl, jenis);
                    return (
                      <Fragment key={tgl + "val"}>
                        <td className={`border border-gray-300 p-0 align-middle ${warna}`} title={tip}>
                          <input
                            type="number"
                            min="0"
                            max="1"
                            step="0.5"
                            aria-label={`Hadir ${pekerja.nama} ${tgl}`}
                            className={`w-8 h-8 text-center text-sm font-medium border-0 focus:ring-2 focus:ring-blue-500 bg-transparent m-0 p-0 ${diedit("H")}`}
                            value={hari?.H || 0}
                            onChange={(e) => handleInputChange(pekerja.nama, tgl, "H", e.target.value)}
                          />
                        </td>
                        <td
                          className={`border border-gray-300 p-0 align-middle ${warna || "bg-blue-50/30"}`}
                          title={tip}
                        >
                          <input
                            type="number"
                            min="0"
                            max="24"
                            step="0.5"
                            aria-label={`Lembur ${pekerja.nama} ${tgl}`}
                            className={`w-8 h-8 text-center text-sm font-medium border-0 focus:ring-2 focus:ring-blue-500 bg-transparent m-0 p-0 ${
                              lemburLebih.includes(tgl) ? "text-orange-600 font-bold" : "text-blue-700"
                            } ${diedit("L")}`}
                            value={hari?.L || 0}
                            onChange={(e) => handleInputChange(pekerja.nama, tgl, "L", e.target.value)}
                          />
                        </td>
                      </Fragment>
                    );
                  })}
                  <td className="px-2 py-1 border border-gray-300 text-center text-sm font-bold bg-yellow-50">
                    {total.H}
                  </td>
                  <td className="px-2 py-1 border border-gray-300 text-center text-sm font-bold text-blue-700 bg-yellow-50">
                    {total.L}
                  </td>
                  <td className="px-2 py-1 border border-gray-300 text-center text-sm font-bold text-green-700 bg-yellow-50">
                    {total.UM}
                  </td>
                  <td className="px-2 py-1 border border-gray-300 text-center">
                    <button
                      onClick={() => bukaModalIndividu(pekerja, unit)}
                      className={`text-xs px-2 py-1 rounded font-bold transition-transform transform active:scale-95 ${
                        pekerja.tglBermasalah.length > 0
                          ? "bg-red-500 hover:bg-red-700 text-white shadow"
                          : "bg-gray-200 hover:bg-gray-300 text-gray-700"
                      }`}
                    >
                      Buat DOC
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
    </div>
  );
}
