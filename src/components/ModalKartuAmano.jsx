import { useState } from "react";
import { useFeedback } from "../utils/feedback";
import {
  STATUS,
  hitungLembur,
  parseJamKartu,
  sortTanggal,
  statusAsal,
} from "../utils/rekap";

const KET_PDF = {
  [STATUS.TANPA_PULANG]: "tidak ada scan pulang",
  [STATUS.TANPA_MASUK]: "tidak ada scan masuk",
  [STATUS.TANPA_SCAN]: "tidak ada scan",
  "": "tidak ada data di aplikasi",
};

// Baris yang perlu/boleh diisi dari kartu untuk satu pekerja.
const barisAwal = (pekerja) =>
  Object.fromEntries(
    sortTanggal(
      Object.keys(pekerja.absen).filter((t) => {
        const h = pekerja.absen[t];
        return (
          h.amano ||
          [STATUS.TANPA_PULANG, STATUS.TANPA_MASUK, STATUS.TANPA_SCAN].includes(h.status)
        );
      }),
    ).map((t) => {
      const a = pekerja.absen[t].amano;
      return [t, { masuk: a?.jamMasuk || "", pulang: a?.jamPulang || "", catatan: a?.catatan || "" }];
    }),
  );

/**
 * Input jam dari kartu Amano untuk hari yang scan aplikasinya tidak lengkap.
 * onSimpan(perubahan: { [nama]: { [tanggal]: { masuk, pulang, catatan } } })
 */
export default function ModalKartuAmano({ rekapData, tanggalList, pengaturan, onClose, onSimpan }) {
  const { info } = useFeedback();
  const [isian, setIsian] = useState(() =>
    Object.fromEntries(rekapData.map((p) => [p.nama, barisAwal(p)])),
  );
  const [filter, setFilter] = useState("perlu"); // perlu | semua

  const ubah = (nama, tgl, field, value) =>
    setIsian((prev) => ({
      ...prev,
      [nama]: { ...prev[nama], [tgl]: { ...prev[nama][tgl], [field]: value } },
    }));

  const tambahTanggal = (nama, tgl) => {
    if (!tgl) return;
    setIsian((prev) => ({
      ...prev,
      [nama]: { ...prev[nama], [tgl]: { masuk: "", pulang: "", catatan: "" } },
    }));
  };

  const tidakValid = [];
  rekapData.forEach((p) =>
    Object.entries(isian[p.nama] || {}).forEach(([tgl, v]) => {
      if (parseJamKartu(v.masuk) === null || parseJamKartu(v.pulang) === null)
        tidakValid.push(`${p.nama} ${tgl}`);
    }),
  );

  const handleSimpan = () => {
    if (tidakValid.length > 0) {
      info({
        judul: "Format jam tidak valid",
        pesan: "Contoh yang benar: 18:00, 18.00, atau 24.10.\n\n- " + tidakValid.join("\n- "),
      });
      return;
    }
    onSimpan(isian);
  };

  const daftar = rekapData.filter(
    (p) => filter === "semua" || Object.keys(isian[p.nama] || {}).length > 0,
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-2">
      <div className="bg-white p-6 rounded-lg shadow-2xl w-full max-w-3xl border-t-4 border-teal-600 max-h-[92vh] flex flex-col">
        <div className="flex justify-between items-start gap-3 mb-1">
          <h3 className="text-xl font-bold text-gray-800">Input Kartu Amano</h3>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="text-sm border rounded p-1"
          >
            <option value="perlu">Pekerja dengan absen bermasalah</option>
            <option value="semua">Semua pekerja</option>
          </select>
        </div>
        <p className="mb-3 text-sm text-gray-600">
          Salin jam dari kartu Amano untuk hari yang scan aplikasinya tidak lengkap. Jam dari
          aplikasi tetap diutamakan; kartu hanya mengisi yang kosong. Format bebas:{" "}
          <code>18:00</code>, <code>18.00</code>, <code>1800</code>, <code>24.10</code> (= 00:10).
          Kosongkan untuk menghapus.
        </p>

        <div className="overflow-y-auto flex-1 border border-gray-200 p-3 mb-3 rounded-md bg-gray-50 space-y-3">
          {daftar.length === 0 && (
            <p className="text-sm text-gray-500">Tidak ada absen bermasalah. Pilih "Semua pekerja" untuk menambah tanggal.</p>
          )}
          {daftar.map((p) => {
            const baris = isian[p.nama] || {};
            const tanggalKosong = tanggalList.filter((t) => !baris[t] && !p.absen[t]?.status);
            return (
              <div key={p.nama} className="bg-white p-3 rounded border border-gray-200 shadow-sm">
                <div className="font-bold text-gray-800 text-sm mb-2 pb-1 border-b">{p.nama}</div>
                {Object.keys(baris).length > 0 && (
                  <table className="w-full text-xs">
                    <thead className="text-gray-500">
                      <tr>
                        <th className="text-left font-medium py-1">Tanggal</th>
                        <th className="text-left font-medium">Aplikasi</th>
                        <th className="text-left font-medium">Kartu masuk</th>
                        <th className="text-left font-medium">Kartu pulang</th>
                        <th className="text-left font-medium">Catatan (jadi alasan BA)</th>
                        <th className="text-right font-medium">Lembur</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortTanggal(Object.keys(baris)).map((tgl) => {
                        const v = baris[tgl];
                        const h = p.absen[tgl] || {};
                        const status = statusAsal(h);
                        const efMasuk = h.jamMasuk || parseJamKartu(v.masuk) || "";
                        const efPulang = h.jamPulang || parseJamKartu(v.pulang) || "";
                        const { L, perluCek } = hitungLembur(efMasuk, efPulang, pengaturan.batasShiftMalam);
                        const salah = (x) => parseJamKartu(x) === null;
                        const input = (field, disabled) => (
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`Kartu ${field} ${p.nama} ${tgl}`}
                            disabled={disabled}
                            placeholder={disabled ? "dari aplikasi" : "--:--"}
                            value={disabled ? "" : v[field]}
                            onChange={(e) => ubah(p.nama, tgl, field, e.target.value)}
                            className={`w-24 p-1 border rounded outline-none focus:ring-2 focus:ring-teal-400 disabled:bg-gray-100 ${
                              !disabled && salah(v[field]) ? "border-red-500 bg-red-50" : ""
                            }`}
                          />
                        );
                        return (
                          <tr key={tgl} className="border-t">
                            <td className="py-1 font-medium text-gray-700 whitespace-nowrap">{tgl}</td>
                            <td className="text-gray-500 whitespace-nowrap">
                              {h.jamMasuk || "--"} / {h.jamPulang || "--"}
                              <div className="text-[10px] text-red-600">{KET_PDF[status] || ""}</div>
                            </td>
                            <td>{input("masuk", Boolean(h.jamMasuk))}</td>
                            <td>{input("pulang", Boolean(h.jamPulang))}</td>
                            <td>
                              <input
                                type="text"
                                list="saran-alasan"
                                placeholder="mis. APK ERROR"
                                value={v.catatan}
                                onChange={(e) => ubah(p.nama, tgl, "catatan", e.target.value)}
                                className="w-full p-1 border rounded outline-none focus:ring-2 focus:ring-teal-400"
                              />
                            </td>
                            <td className="text-right font-bold text-blue-700 whitespace-nowrap">
                              {!efPulang ? "–" : perluCek ? "manual" : `${L} jam`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
                {tanggalKosong.length > 0 && (
                  <label className="mt-2 flex items-center gap-2 text-xs text-gray-600">
                    + Tambah tanggal tanpa data aplikasi:
                    <select
                      value=""
                      onChange={(e) => tambahTanggal(p.nama, e.target.value)}
                      className="border rounded p-1"
                    >
                      <option value="">pilih...</option>
                      {tanggalKosong.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            );
          })}
        </div>

        <datalist id="saran-alasan">
          <option value="Aplikasi absensi error" />
          <option value="HP rusak / baterai habis" />
          <option value="Tidak ada sinyal internet" />
        </datalist>

        <div className="flex justify-end space-x-3 pt-2 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-sm font-bold"
          >
            Batal
          </button>
          <button
            onClick={handleSimpan}
            className="px-5 py-2 bg-teal-600 text-white rounded hover:bg-teal-700 text-sm font-bold shadow"
          >
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
}
