import { Fragment, useState } from "react";
import {
  generateBeritaAcara,
  generateBeritaAcaraMassal,
} from "../utils/exportDoc";
import { findPekerja, getUnitKerja } from "../utils/pekerja";
import {
  STATUS,
  applyEdit,
  buildRekap,
  hitungTotal,
  keteranganAbsen,
  sortTanggal,
} from "../utils/rekap";

const LABEL_STATUS = {
  [STATUS.TANPA_PULANG]: "Tidak ada scan pulang",
  [STATUS.TANPA_MASUK]: "Tidak ada scan masuk",
  [STATUS.SHIFT_MALAM]: "Shift malam: lembur diisi manual",
  [STATUS.TANPA_SCAN]: "Tidak ada scan masuk & pulang",
};

const tooltipHari = (hari) => {
  if (!hari || !hari.status) return "Tidak ada data presensi";
  const baris = [
    `Masuk: ${hari.jamMasuk || "-"}`,
    `Pulang: ${hari.jamPulang || "-"}`,
  ];
  if (LABEL_STATUS[hari.status]) baris.push(LABEL_STATUS[hari.status]);
  if (hari.diedit) baris.push("Sudah diedit manual");
  return baris.join("\n");
};

const warnaSel = (pekerja, tgl) => {
  if (pekerja.tglBermasalah.includes(tgl)) return "bg-red-100";
  if (pekerja.absen[tgl]?.status === STATUS.SHIFT_MALAM) return "bg-amber-100";
  return "";
};

// Daftar tanggal terpilih -> item Berita Acara (urut, dengan keterangan absen).
const keItemBA = (pekerja, selectedTgl) =>
  sortTanggal(selectedTgl).map((tanggal) => ({
    tanggal,
    absen: keteranganAbsen(pekerja.absen[tanggal]?.status),
  }));

export default function DataGrid({
  rawTextData,
  pekerjaDB,
  pengaturan,
  onReset,
}) {
  const [initialData] = useState(() => buildRekap(rawTextData, pengaturan));
  const { tanggalList } = initialData;
  const [rekapData, setRekapData] = useState(initialData.rekapData);
  const [isExporting, setIsExporting] = useState(false);

  const [modalBA, setModalBA] = useState({
    isOpen: false,
    nama: "",
    unit: "",
    selectedTgl: [],
  });
  const [modalMassal, setModalMassal] = useState({ isOpen: false, items: [] });

  // Info master per pekerja dihitung ulang setiap render, jadi perubahan
  // Master Pekerja (unit, hak UM, upah) langsung terlihat di tabel.
  const infoPekerja = (nama) => {
    const db = findPekerja(pekerjaDB, nama);
    return {
      db,
      unit: getUnitKerja(db, pengaturan.unitDefault),
      hakUM: Boolean(db?.statusUM),
    };
  };

  const belumTerdaftar = rekapData
    .filter((p) => !findPekerja(pekerjaDB, p.nama))
    .map((p) => p.nama);
  const upahKosong = rekapData
    .filter((p) => {
      const db = findPekerja(pekerjaDB, p.nama);
      return db && (!Number(db.upahHarian) || !Number(db.upahLembur));
    })
    .map((p) => p.nama);
  const jumlahPerluCek = rekapData.reduce(
    (n, p) =>
      n +
      tanggalList.filter((t) => p.absen[t]?.status === STATUS.SHIFT_MALAM)
        .length,
    0,
  );

  const handleInputChange = (nama, tanggal, field, value) => {
    setRekapData((prev) =>
      prev.map((p) =>
        p.nama === nama ? applyEdit(p, tanggal, field, value) : p,
      ),
    );
  };

  const findRekap = (nama) => rekapData.find((p) => p.nama === nama);

  // --- Modal individu ---
  const handleBukaModal = (pekerja, unit) => {
    setModalBA({
      isOpen: true,
      nama: pekerja.nama,
      unit,
      selectedTgl: [...pekerja.tglBermasalah],
    });
  };

  const toggleTglIndividu = (tgl) => {
    setModalBA((prev) => ({
      ...prev,
      selectedTgl: prev.selectedTgl.includes(tgl)
        ? prev.selectedTgl.filter((d) => d !== tgl)
        : [...prev.selectedTgl, tgl],
    }));
  };

  const handleCetakBA = () => {
    if (modalBA.selectedTgl.length === 0) {
      alert("Pilih minimal 1 tanggal untuk dibuatkan Berita Acara!");
      return;
    }
    generateBeritaAcara(
      modalBA.nama,
      modalBA.unit,
      keItemBA(findRekap(modalBA.nama), modalBA.selectedTgl),
      pengaturan,
    );
    setModalBA((prev) => ({ ...prev, isOpen: false }));
  };

  // --- Modal massal ---
  const handleBukaModalMassal = () => {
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
    setModalMassal({ isOpen: true, items });
  };

  const handleToggleTanggalMassal = (namaPekerja, tgl) => {
    setModalMassal((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.nama !== namaPekerja) return item;
        const selectedTgl = item.selectedTgl.includes(tgl)
          ? item.selectedTgl.filter((d) => d !== tgl)
          : [...item.selectedTgl, tgl];
        return { ...item, selectedTgl };
      }),
    }));
  };

  const handleCetakMassalConfirm = () => {
    const validList = modalMassal.items
      .filter((item) => item.selectedTgl.length > 0)
      .map((item) => ({
        nama: item.nama,
        unitKerja: item.unitKerja,
        tanggalItems: keItemBA(findRekap(item.nama), item.selectedTgl),
      }));

    if (validList.length === 0) {
      alert("Pilih minimal 1 tanggal pada salah satu pekerja untuk dicetak!");
      return;
    }

    const periodeText =
      tanggalList.length > 0
        ? `${tanggalList[0]}_sd_${tanggalList[tanggalList.length - 1]}`
        : "";
    generateBeritaAcaraMassal(validList, periodeText, pengaturan);
    setModalMassal({ isOpen: false, items: [] });
  };

  // --- Export Excel ---
  const handleExportExcel = async () => {
    const peringatan = [];
    if (belumTerdaftar.length > 0) {
      peringatan.push(
        `${belumTerdaftar.length} pekerja belum terdaftar di Master Pekerja (upah dihitung Rp 0):\n- ` +
          belumTerdaftar.slice(0, 10).join("\n- "),
      );
    }
    if (upahKosong.length > 0) {
      peringatan.push(
        `${upahKosong.length} pekerja upah harian/lemburnya masih 0:\n- ` +
          upahKosong.slice(0, 10).join("\n- "),
      );
    }
    if (jumlahPerluCek > 0) {
      peringatan.push(
        `${jumlahPerluCek} hari shift malam belum tentu sudah diisi lemburnya.`,
      );
    }
    if (
      peringatan.length > 0 &&
      !window.confirm(
        "PERHATIAN:\n\n" +
          peringatan.join("\n\n") +
          "\n\nTetap export ke Excel?",
      )
    ) {
      return;
    }

    setIsExporting(true);
    try {
      const { generateExcel } = await import("../utils/exportExcel");
      await generateExcel(tanggalList, rekapData, pekerjaDB, pengaturan);
    } catch (error) {
      console.error(error);
      alert("Gagal membuat file Excel: " + (error?.message || error));
    } finally {
      setIsExporting(false);
    }
  };

  if (rekapData.length === 0) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-md mb-8 border-t-4 border-red-500">
        <h2 className="text-xl font-bold text-gray-800 mb-2">
          Data presensi tidak ditemukan
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          Tidak ada baris dengan format tanggal (dd-mm-yyyy) diikuti nama
          pekerja di PDF ini. Pastikan file yang diunggah adalah laporan
          presensi yang benar.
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
      <div className="flex flex-col md:flex-row justify-between items-center mb-4">
        <h2 className="text-xl font-bold text-gray-800">
          Langkah 2: Preview & Edit Rekap Opname
        </h2>
        <div className="mt-4 md:mt-0 flex flex-wrap gap-2">
          <button
            onClick={onReset}
            className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 text-sm font-medium"
          >
            Batal / Upload Ulang
          </button>
          <button
            onClick={handleBukaModalMassal}
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm font-bold shadow"
          >
            Cetak Semua BA (1 File)
          </button>
          <button
            onClick={handleExportExcel}
            disabled={isExporting}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm font-bold shadow disabled:opacity-60"
          >
            {isExporting ? "Membuat Excel..." : "Export ke Excel (Selesai)"}
          </button>
        </div>
      </div>

      {(belumTerdaftar.length > 0 || upahKosong.length > 0) && (
        <div className="mb-4 p-3 rounded border border-amber-300 bg-amber-50 text-sm text-amber-900 space-y-1">
          {belumTerdaftar.length > 0 && (
            <p>
              <b>{belumTerdaftar.length} pekerja belum terdaftar</b> di Master
              Pekerja, upahnya akan dihitung Rp 0. Pastikan ejaan namanya sama
              dengan di PDF: {belumTerdaftar.join(", ")}.
            </p>
          )}
          {upahKosong.length > 0 && (
            <p>
              <b>Upah masih 0</b> untuk: {upahKosong.join(", ")}.
            </p>
          )}
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-4 text-xs text-gray-600">
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 bg-red-100 border" /> Absen
          bermasalah (scan masuk/pulang tidak ada)
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 bg-amber-100 border" /> Shift
          malam, isi lembur manual
        </span>
        <span className="flex items-center gap-1">
          <span className="font-bold text-purple-700">ungu</span> = sudah
          diedit manual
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
                  className="px-2 py-1 border border-gray-300 text-center text-xs font-bold text-gray-700 whitespace-nowrap"
                >
                  {tgl.substring(0, 5)}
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

              return (
                <tr
                  key={pekerja.nama}
                  className="hover:bg-blue-50 transition-colors"
                >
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
                    const warna = warnaSel(pekerja, tgl);
                    const teksEdit = hari?.diedit ? "text-purple-700 font-bold" : "";
                    return (
                      <Fragment key={tgl + "val"}>
                        <td
                          className={`border border-gray-300 p-0 align-middle ${warna}`}
                          title={tooltipHari(hari)}
                        >
                          <input
                            type="number"
                            min="0"
                            max="1"
                            step="0.5"
                            aria-label={`Hadir ${pekerja.nama} ${tgl}`}
                            className={`w-8 h-8 text-center text-sm font-medium border-0 focus:ring-2 focus:ring-blue-500 bg-transparent m-0 p-0 ${teksEdit}`}
                            value={hari?.H || 0}
                            onChange={(e) =>
                              handleInputChange(pekerja.nama, tgl, "H", e.target.value)
                            }
                          />
                        </td>
                        <td
                          className={`border border-gray-300 p-0 align-middle ${warna || "bg-blue-50/30"}`}
                          title={tooltipHari(hari)}
                        >
                          <input
                            type="number"
                            min="0"
                            max="24"
                            step="0.5"
                            aria-label={`Lembur ${pekerja.nama} ${tgl}`}
                            className={`w-8 h-8 text-center text-sm font-medium text-blue-700 border-0 focus:ring-2 focus:ring-blue-500 bg-transparent m-0 p-0 ${teksEdit}`}
                            value={hari?.L || 0}
                            onChange={(e) =>
                              handleInputChange(pekerja.nama, tgl, "L", e.target.value)
                            }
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
                      onClick={() => handleBukaModal(pekerja, unit)}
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

      {/* --- MODAL PILIH TANGGAL INDIVIDU --- */}
      {modalBA.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-2xl w-full max-w-sm border-t-4 border-red-500">
            <h3 className="text-lg font-bold text-gray-800 mb-1">
              Pilih Tanggal Berita Acara
            </h3>
            <p className="mb-4 text-sm text-gray-600">
              Pekerja:{" "}
              <span className="font-bold text-gray-900">{modalBA.nama}</span>
            </p>

            <div className="max-h-56 overflow-y-auto border border-gray-200 p-3 mb-5 rounded-md bg-gray-50">
              {tanggalList.map((tgl) => {
                const status = findRekap(modalBA.nama)?.absen[tgl]?.status;
                return (
                  <label
                    key={tgl}
                    className="flex items-center space-x-3 mb-2 cursor-pointer p-1 hover:bg-gray-100 rounded"
                  >
                    <input
                      type="checkbox"
                      checked={modalBA.selectedTgl.includes(tgl)}
                      onChange={() => toggleTglIndividu(tgl)}
                      className="w-4 h-4 rounded text-red-600 focus:ring-red-500 border-gray-300"
                    />
                    <span className="text-sm font-medium text-gray-700">
                      {tgl}
                    </span>
                    {LABEL_STATUS[status] && (
                      <span className="text-[11px] text-red-600">
                        {LABEL_STATUS[status]}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end space-x-3">
              <button
                onClick={() =>
                  setModalBA((prev) => ({ ...prev, isOpen: false }))
                }
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-sm font-bold"
              >
                Batal
              </button>
              <button
                onClick={handleCetakBA}
                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm font-bold shadow"
              >
                Cetak DOC
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL PILIH TANGGAL MASSAL --- */}
      {modalMassal.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-2xl w-full max-w-xl border-t-4 border-red-600 max-h-[90vh] flex flex-col">
            <h3 className="text-xl font-bold text-gray-800 mb-1">
              Filter Berita Acara Massal
            </h3>
            <p className="mb-4 text-sm text-gray-600">
              Pilih tanggal yang ingin dicetak untuk masing-masing pekerja
              sebelum menggabungkannya ke dalam 1 file Word.
            </p>

            <div className="overflow-y-auto flex-1 border border-gray-200 p-4 mb-4 rounded-md bg-gray-50 space-y-4">
              {modalMassal.items.map((item) => (
                <div
                  key={item.nama}
                  className="bg-white p-3 rounded border border-gray-200 shadow-sm"
                >
                  <div className="flex justify-between items-center mb-2 pb-1 border-b">
                    <span className="font-bold text-gray-800 text-sm">
                      {item.nama}
                    </span>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-medium">
                      {item.unitKerja}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {tanggalList.map((tgl) => {
                      const dipilih = item.selectedTgl.includes(tgl);
                      return (
                        <label
                          key={tgl}
                          className="flex items-center space-x-2 cursor-pointer text-xs p-1 hover:bg-gray-50 rounded"
                        >
                          <input
                            type="checkbox"
                            checked={dipilih}
                            onChange={() =>
                              handleToggleTanggalMassal(item.nama, tgl)
                            }
                            className="w-3.5 h-3.5 rounded text-red-600 focus:ring-red-500 border-gray-300"
                          />
                          <span
                            className={
                              dipilih ? "font-bold text-gray-900" : "text-gray-500"
                            }
                          >
                            {tgl}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end space-x-3 pt-2 border-t">
              <button
                onClick={() => setModalMassal({ isOpen: false, items: [] })}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-sm font-bold"
              >
                Batal
              </button>
              <button
                onClick={handleCetakMassalConfirm}
                className="px-5 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm font-bold shadow"
              >
                Cetak 1 File Massal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
