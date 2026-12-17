import { rekapPerUnit, formatRupiah } from "../utils/gaji";
import { convertTerbilang } from "../utils/terbilang";
import { labelPeriode } from "../utils/sesi";

const angka = (n) => (Number(n) || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });
const rp = (n) => (Number(n) || 0).toLocaleString("id-ID");

/**
 * Preview isi sheet "Rekap" (upah) sebelum file Excel dibuat.
 * peringatan: string[] (ditampilkan di atas tabel)
 */
export default function ModalPreviewRekap({
  tanggalList,
  rekapData,
  pekerjaDB,
  pengaturan,
  peringatan,
  isExporting,
  onClose,
  onExport,
}) {
  const { grup, total } = rekapPerUnit(rekapData, pekerjaDB, tanggalList, pengaturan);
  const semua = grup.flatMap((g) => g.baris);
  const jumlah = (k) => semua.reduce((n, b) => n + (b.gaji[k] || 0), 0);

  const th = "px-2 py-2 border border-gray-300 text-xs font-bold text-gray-700";
  const td = "px-2 py-1.5 border border-gray-300 text-sm";

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-2">
      <div className="bg-white p-6 rounded-lg shadow-2xl w-full max-w-6xl border-t-4 border-green-600 max-h-[94vh] flex flex-col">
        <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-2 mb-3">
          <div>
            <h3 className="text-xl font-bold text-gray-800">Preview Rekap Upah</h3>
            <p className="text-sm text-gray-600">
              {pengaturan.namaPerusahaan} · Proyek {pengaturan.namaProyek} · Periode{" "}
              {labelPeriode(tanggalList)}
            </p>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            {[
              ["Pekerja", semua.length],
              ["Total hari", angka(jumlah("H"))],
              ["Total lembur", `${angka(jumlah("L"))} jam`],
              ["Total UM", `${angka(jumlah("UM"))} porsi`],
            ].map(([label, nilai]) => (
              <div key={label} className="bg-gray-50 border rounded px-3 py-1.5">
                <div className="text-gray-500">{label}</div>
                <div className="font-bold text-gray-900 text-sm">{nilai}</div>
              </div>
            ))}
          </div>
        </div>

        {peringatan.length > 0 && (
          <div className="mb-3 p-3 rounded border border-amber-300 bg-amber-50 text-sm text-amber-900">
            <b>Periksa sebelum export:</b>
            <ul className="list-disc ml-5 mt-1 space-y-0.5">
              {peringatan.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="overflow-auto flex-1 border rounded">
          <table className="min-w-full border-collapse">
            <thead className="bg-gray-100 sticky top-0 z-10">
              <tr>
                <th className={th}>No</th>
                <th className={`${th} text-left`}>Nama</th>
                <th className={th}>Hari</th>
                <th className={th}>Upah (Rp/Hari)</th>
                <th className={th}>Lembur (Jam)</th>
                <th className={th}>Upah (Rp/Jam)</th>
                <th className={th}>UM (Porsi)</th>
                <th className={th}>UM (Rp/Porsi)</th>
                <th className={`${th} bg-yellow-100`}>Jumlah (Rp)</th>
                <th className={`${th} text-left`}>Rekening</th>
              </tr>
            </thead>
            {grup.map((g) => (
              <tbody key={g.unit}>
                <tr className="bg-blue-50">
                  <td colSpan={10} className={`${td} font-bold text-blue-800`}>
                    {g.unit}
                  </td>
                </tr>
                {g.baris.map(({ no, pekerja, gaji }) => {
                  const masalah = !gaji.terdaftar
                    ? "Belum terdaftar di Master Pekerja"
                    : !gaji.upahHarian || !gaji.upahLembur
                      ? "Upah harian/lembur masih 0"
                      : "";
                  return (
                    <tr key={pekerja.nama} className={masalah ? "bg-amber-50" : "hover:bg-gray-50"} title={masalah}>
                      <td className={`${td} text-center`}>{no}</td>
                      <td className={`${td} whitespace-nowrap`}>
                        {pekerja.nama}
                        {masalah && <span className="ml-1 text-[10px] font-bold text-amber-700">⚠ {masalah}</span>}
                      </td>
                      <td className={`${td} text-center`}>{angka(gaji.H)}</td>
                      <td className={`${td} text-right ${!gaji.upahHarian ? "text-red-600 font-bold" : ""}`}>
                        {rp(gaji.upahHarian)}
                      </td>
                      <td className={`${td} text-center`}>{angka(gaji.L)}</td>
                      <td className={`${td} text-right ${!gaji.upahLembur ? "text-red-600 font-bold" : ""}`}>
                        {rp(gaji.upahLembur)}
                      </td>
                      <td className={`${td} text-center`}>{angka(gaji.UM)}</td>
                      <td className={`${td} text-right`}>{rp(gaji.nominalUM)}</td>
                      <td className={`${td} text-right font-semibold bg-yellow-50`}>{rp(gaji.jumlah)}</td>
                      <td className={`${td} text-xs text-gray-600 whitespace-nowrap`}>
                        {gaji.db.bank ? `${gaji.db.bank} ${gaji.db.rekening}` : "-"}
                        {gaji.db.atasNama && <div className="text-gray-400">a/n {gaji.db.atasNama}</div>}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-gray-50">
                  <td colSpan={8} className={`${td} text-right text-gray-600`}>
                    Subtotal {g.unit}
                  </td>
                  <td className={`${td} text-right font-bold`}>{rp(g.subtotal)}</td>
                  <td className={td} />
                </tr>
              </tbody>
            ))}
            <tfoot>
              <tr className="bg-green-50">
                <td colSpan={8} className={`${td} text-right font-extrabold`}>
                  JUMLAH
                </td>
                <td className={`${td} text-right font-extrabold text-green-800`}>{rp(total)}</td>
                <td className={td} />
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="mt-2 text-sm italic text-gray-700">
          Terbilang: <b>{convertTerbilang(total)}</b>
        </p>

        <div className="flex flex-wrap justify-between items-center gap-3 pt-3 mt-2 border-t">
          <span className="text-lg font-extrabold text-gray-900">Total: {formatRupiah(total)}</span>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-sm font-bold"
            >
              Kembali ke Tabel
            </button>
            <button
              onClick={onExport}
              disabled={isExporting}
              className="px-5 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm font-bold shadow disabled:opacity-60"
            >
              {isExporting ? "Membuat Excel..." : "Export ke Excel"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
