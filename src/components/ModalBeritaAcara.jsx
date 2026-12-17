import { useState } from "react";
import { useFeedback } from "../utils/feedback";
import { keteranganAbsen, sortTanggal, statusAsal } from "../utils/rekap";

const SARAN_ALASAN = [
  "HP rusak / baterai habis",
  "Tidak ada sinyal internet",
  "Aplikasi absensi error",
  "Lupa absen",
];

const hariIniISO = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const LABEL_STATUS_SINGKAT = {
  tanpaPulang: "tanpa pulang",
  tanpaMasuk: "tanpa masuk",
  tanpaScan: "tanpa scan",
};

/**
 * Modal pemilihan tanggal + alasan untuk Berita Acara.
 * items: [{ nama, unitKerja, selectedTgl: [] }] (1 item = per pekerja, >1 = massal)
 * onCetak(items: [{ nama, unitKerja, tanggalItems }], opsi: { tanggalBA })
 */
export default function ModalBeritaAcara({
  judul,
  items: initialItems,
  tanggalList,
  rekapData,
  onClose,
  onCetak,
}) {
  const { info } = useFeedback();
  // Alasan BA yang pernah dicetak, atau catatan kartu Amano (mis. "APK ERROR"),
  // dipakai sebagai alasan awal.
  const [items, setItems] = useState(() =>
    initialItems.map((it) => {
      const absen = rekapData.find((p) => p.nama === it.nama)?.absen || {};
      const alasan = {};
      Object.entries(absen).forEach(([t, h]) => {
        const awal = h.alasanBA || h.amano?.catatan;
        if (awal) alasan[t] = awal;
      });
      return { ...it, alasan };
    }),
  );
  const [alasanUmum, setAlasanUmum] = useState("");
  const [isiTanggal, setIsiTanggal] = useState(false);
  const [tanggalBA, setTanggalBA] = useState(hariIniISO);

  const absenOf = (nama) => rekapData.find((p) => p.nama === nama)?.absen || {};

  const ubahItem = (nama, fn) =>
    setItems((prev) => prev.map((it) => (it.nama === nama ? fn(it) : it)));

  const toggleTgl = (nama, tgl) =>
    ubahItem(nama, (it) => ({
      ...it,
      selectedTgl: it.selectedTgl.includes(tgl)
        ? it.selectedTgl.filter((d) => d !== tgl)
        : [...it.selectedTgl, tgl],
    }));

  const setAlasan = (nama, tgl, value) =>
    ubahItem(nama, (it) => ({ ...it, alasan: { ...it.alasan, [tgl]: value } }));

  const handleCetak = () => {
    const valid = items
      .filter((it) => it.selectedTgl.length > 0)
      .map((it) => {
        const absen = absenOf(it.nama);
        return {
          nama: it.nama,
          unitKerja: it.unitKerja,
          tanggalItems: sortTanggal(it.selectedTgl).map((tanggal) => ({
            tanggal,
            absen: keteranganAbsen(statusAsal(absen[tanggal])),
            alasan: (it.alasan[tanggal] || "").trim() || alasanUmum.trim(),
          })),
        };
      });
    if (valid.length === 0) {
      info({ judul: "Belum ada tanggal dipilih", pesan: "Pilih minimal 1 tanggal untuk dibuatkan Berita Acara." });
      return;
    }
    let opsi = {};
    if (isiTanggal && tanggalBA) {
      const [y, m, d] = tanggalBA.split("-").map(Number);
      opsi = { tanggalBA: new Date(y, m - 1, d) };
    }
    onCetak(valid, opsi);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-2">
      <div className="bg-white p-6 rounded-lg shadow-2xl w-full max-w-2xl border-t-4 border-red-600 max-h-[92vh] flex flex-col">
        <h3 className="text-xl font-bold text-gray-800 mb-1">{judul}</h3>
        <p className="mb-3 text-sm text-gray-600">
          Centang tanggal yang dibuatkan Berita Acara, lalu isi alasannya (boleh
          dikosongkan untuk ditulis tangan).
        </p>

        <datalist id="saran-alasan">
          {SARAN_ALASAN.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>

        <div className="overflow-y-auto flex-1 border border-gray-200 p-3 mb-3 rounded-md bg-gray-50 space-y-3">
          {items.map((item) => {
            const absen = absenOf(item.nama);
            return (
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
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                  {tanggalList.map((tgl) => {
                    const dipilih = item.selectedTgl.includes(tgl);
                    const status = absen[tgl]?.amano
                      ? "kartu Amano"
                      : LABEL_STATUS_SINGKAT[absen[tgl]?.status];
                    return (
                      <label
                        key={tgl}
                        className="flex items-center gap-1.5 cursor-pointer text-xs p-1 hover:bg-gray-50 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={dipilih}
                          onChange={() => toggleTgl(item.nama, tgl)}
                          className="w-3.5 h-3.5 rounded text-red-600 border-gray-300"
                        />
                        <span className={dipilih ? "font-bold text-gray-900" : "text-gray-500"}>
                          {tgl.substring(0, 5)}
                        </span>
                        {status && <span className="text-[10px] text-red-600">{status}</span>}
                      </label>
                    );
                  })}
                </div>
                {item.selectedTgl.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {sortTanggal(item.selectedTgl).map((tgl) => (
                      <div key={tgl} className="flex items-center gap-2 text-xs">
                        <span className="w-20 shrink-0 font-medium text-gray-700">{tgl}</span>
                        <input
                          type="text"
                          list="saran-alasan"
                          placeholder={alasanUmum || "Alasan (opsional)"}
                          aria-label={`Alasan ${item.nama} ${tgl}`}
                          className="flex-1 p-1 border rounded focus:ring-2 focus:ring-red-400 outline-none"
                          value={item.alasan[tgl] || ""}
                          onChange={(e) => setAlasan(item.nama, tgl, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-2 mb-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="w-44 shrink-0 text-gray-700">Alasan untuk yang kosong</span>
            <input
              type="text"
              list="saran-alasan"
              placeholder="Opsional"
              className="flex-1 p-1.5 border rounded focus:ring-2 focus:ring-red-400 outline-none"
              value={alasanUmum}
              onChange={(e) => setAlasanUmum(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isiTanggal}
              onChange={(e) => setIsiTanggal(e.target.checked)}
              className="w-4 h-4 rounded text-red-600 border-gray-300"
            />
            <span className="text-gray-700">Isi hari &amp; tanggal pembuatan BA:</span>
            <input
              type="date"
              disabled={!isiTanggal}
              className="p-1 border rounded disabled:opacity-50"
              value={tanggalBA}
              onChange={(e) => setTanggalBA(e.target.value)}
            />
          </label>
        </div>

        <div className="flex justify-end space-x-3 pt-2 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-sm font-bold"
          >
            Batal
          </button>
          <button
            onClick={handleCetak}
            className="px-5 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm font-bold shadow"
          >
            Cetak DOC
          </button>
        </div>
      </div>
    </div>
  );
}
