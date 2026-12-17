import { Fragment, useState } from "react";
import {
  dataExcelRiwayat,
  gajiDariRiwayat,
  periodeTeksRiwayat,
  rincianHarianRiwayat,
  trenLembur,
} from "../utils/riwayat";
import { LABEL_STATUS, statusAsal } from "../utils/rekap";
import { namaHari } from "../utils/kalender";
import { formatRupiah } from "../utils/gaji";
import { useFeedback } from "../utils/feedback";

const ringkas = (p) => p.tanggalAwal.substring(0, 5) + "–" + p.tanggalAkhir.substring(0, 5);

// Download slip gaji dari riwayat: semua pekerja periode itu, atau satu pekerja.
const cetakSlip = async (konfirmasi, entri, pekerjaDB, pengaturan, nama) => {
  const hasil = gajiDariRiwayat(entri, pekerjaDB, pengaturan);
  const pilih = (list) => (nama ? list.filter((n) => n === nama) : list);
  const daftar = nama ? hasil.daftar.filter((g) => g.nama === nama) : hasil.daftar;
  const dariMaster = pilih(hasil.dariMaster);
  const selisih = pilih(hasil.selisih);
  if (dariMaster.length > 0) {
    let pesan =
      `Riwayat periode ${entri.periode} disimpan sebelum tarif ikut tersimpan, ` +
      `jadi tarif dan rekening diambil dari Master Pekerja saat ini.`;
    if (selisih.length > 0) {
      pesan +=
        `\n\nTotal hasil hitung ulang BERBEDA dari total yang tersimpan untuk:\n` +
        selisih.map((n) => `- ${n}`).join("\n") +
        `\n\nKemungkinan tarif sudah berubah sejak periode itu.`;
    }
    const ok = await konfirmasi({ judul: "Tarif dari Master saat ini", pesan, ok: "Download Slip" });
    if (!ok) return;
  }
  const { generateSlipRiwayat } = await import("../utils/exportSlip");
  generateSlipRiwayat(daftar, periodeTeksRiwayat(entri), pengaturan, nama);
};

// Download ulang file Excel periode riwayat (format sama dengan export di tab Rekap).
const downloadExcel = async ({ info, toast }, entri, pengaturan) => {
  const data = dataExcelRiwayat(entri, pengaturan);
  if (!data) {
    await info({
      judul: "Excel tidak bisa dibuat ulang",
      pesan:
        `Riwayat periode ${entri.periode} disimpan sebelum absen harian ikut tersimpan, ` +
        "jadi isi sheet Absen tidak bisa disusun ulang.\n\n" +
        "Upload ulang PDF presensi periode tersebut di tab Rekap untuk membuat Excel-nya. " +
        "Periode yang di-export mulai sekarang bisa di-download ulang dari sini.",
    });
    return;
  }
  try {
    const { generateExcel } = await import("../utils/exportExcel");
    await generateExcel(data.tanggalList, data.rekapData, data.pekerjaDB, data.pengaturan);
    toast(`Excel periode ${entri.periode} dibuat.`);
  } catch (error) {
    console.error(error);
    toast("Gagal membuat file Excel: " + (error?.message || error), "galat");
  }
};

// Rincian per tanggal satu pekerja: jam scan, kartu Amano, edit manual, alasan BA.
function RincianHarian({ entri, nama }) {
  const rincian = rincianHarianRiwayat(entri, nama);
  if (!rincian) {
    return (
      <p className="text-xs text-gray-500">
        Riwayat ini disimpan sebelum absen harian ikut tersimpan, jadi rincian per tanggal tidak tersedia.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      {!rincian.lengkap && (
        <p className="mb-2 text-xs text-amber-700">
          Riwayat ini disimpan sebelum jam scan & status ikut tersimpan: yang tersedia hanya H/L, edit manual, dan kartu
          Amano.
        </p>
      )}
      <table className="min-w-full border bg-white text-xs">
        <thead className="bg-gray-100 text-gray-600">
          <tr>
            <th className="px-2 py-1.5 text-left">Tanggal</th>
            <th className="px-2 py-1.5 text-center">Masuk</th>
            <th className="px-2 py-1.5 text-center">Pulang</th>
            <th className="px-2 py-1.5 text-left">Kartu Amano</th>
            <th className="px-2 py-1.5 text-right">H</th>
            <th className="px-2 py-1.5 text-right">L</th>
            <th className="px-2 py-1.5 text-left">Keterangan</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rincian.hari.map((h) => {
            const kosong = !h.H && !h.L && !h.status && !h.amano && !h.diedit && !h.dibuatBA;
            const ket = [];
            const status = h.amano ? statusAsal(h) : h.status;
            if (LABEL_STATUS[status]) ket.push(LABEL_STATUS[status]);
            if (h.status && h.status !== status && LABEL_STATUS[h.status]) ket.push(LABEL_STATUS[h.status]);
            if (h.diedit && h.asli) ket.push(`Diedit manual (semula H ${h.asli.H}, L ${h.asli.L})`);
            if (h.dibuatBA || h.alasanBA) ket.push(`Berita Acara${h.alasanBA ? `: ${h.alasanBA}` : ""}`);
            return (
              <tr key={h.tanggal} className={kosong ? "text-gray-400" : ""}>
                <td className="whitespace-nowrap px-2 py-1">
                  {namaHari(h.tanggal).substring(0, 3)}, {h.tanggal}
                </td>
                <td className="px-2 py-1 text-center">{h.jamMasuk || (kosong ? "" : "-")}</td>
                <td className="px-2 py-1 text-center">{h.jamPulang || (kosong ? "" : "-")}</td>
                <td className="whitespace-nowrap px-2 py-1">
                  {h.amano
                    ? [h.amano.jamMasuk && `Masuk ${h.amano.jamMasuk}`, h.amano.jamPulang && `Pulang ${h.amano.jamPulang}`]
                        .filter(Boolean)
                        .join(", ") + (h.amano.catatan ? ` (${h.amano.catatan})` : "")
                    : ""}
                </td>
                <td className="px-2 py-1 text-right">{h.H || (kosong ? "" : 0)}</td>
                <td className={`px-2 py-1 text-right ${h.diedit ? "font-bold text-purple-700" : ""}`}>
                  {h.L || (kosong ? "" : 0)}
                </td>
                <td className="px-2 py-1">{kosong ? "Tidak ada data presensi" : ket.join(" · ")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Riwayat({ riwayat, onHapus, pekerjaDB = [], pengaturan }) {
  const { konfirmasi, toast, info } = useFeedback();
  const [dipilih, setDipilih] = useState(null);
  const [pekerjaBuka, setPekerjaBuka] = useState(null);
  const [tampil, setTampil] = useState("periode"); // periode | tren

  if (riwayat.length === 0) {
    return (
      <section>
        <h2 className="text-2xl font-bold text-gray-800">Riwayat Rekap</h2>
        <p className="text-sm text-gray-600 mt-1">
          Belum ada riwayat. Setiap kali Export ke Excel, ringkasan periode tersebut disimpan di
          sini.
        </p>
      </section>
    );
  }

  const detail = riwayat.find((r) => r.id === dipilih);
  const tren = trenLembur(riwayat, 6);
  // Skala batang sama untuk seluruh tabel agar antar pekerja bisa dibandingkan.
  const maks = Math.max(
    1,
    ...tren.baris.flatMap((b) => Object.values(b.nilai).map((v) => v.L || 0)),
  );

  return (
    <section>
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-3 mb-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Riwayat Rekap</h2>
          <p className="text-sm text-gray-600">
            Disimpan otomatis setiap Export ke Excel ({riwayat.length} periode).
          </p>
        </div>
        <div className="flex rounded overflow-hidden border border-slate-300 text-sm font-bold">
          {[
            ["periode", "Per Periode"],
            ["tren", "Tren Lembur"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTampil(key)}
              className={`px-4 py-2 ${tampil === key ? "bg-slate-700 text-white" : "bg-white text-slate-700 hover:bg-slate-100"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tampil === "periode" ? (
        <div className="bg-white rounded-lg shadow-md overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Periode</th>
                <th className="px-4 py-3 text-right">Pekerja</th>
                <th className="px-4 py-3 text-right">Total Hari</th>
                <th className="px-4 py-3 text-right">Total Lembur</th>
                <th className="px-4 py-3 text-right">Total Gaji</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {riwayat.map((r) => {
                const sum = (k) => r.pekerja.reduce((n, p) => n + (p[k] || 0), 0);
                return (
                  <tr key={r.id} className={dipilih === r.id ? "bg-blue-50" : "hover:bg-gray-50"}>
                    <td className="px-4 py-2 font-medium">{r.periode}</td>
                    <td className="px-4 py-2 text-right">{r.pekerja.length}</td>
                    <td className="px-4 py-2 text-right">{sum("H")}</td>
                    <td className="px-4 py-2 text-right">{sum("L")} jam</td>
                    <td className="px-4 py-2 text-right font-semibold">{formatRupiah(r.total)}</td>
                    <td className="px-4 py-2 text-center space-x-3 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setDipilih(dipilih === r.id ? null : r.id);
                          setPekerjaBuka(null);
                        }}
                        className="text-indigo-600 hover:text-indigo-900 font-semibold"
                      >
                        {dipilih === r.id ? "Tutup" : "Detail"}
                      </button>
                      <button
                        onClick={() => downloadExcel({ info, toast }, r, pengaturan)}
                        className={`font-semibold ${dataExcelRiwayat(r, pengaturan) ? "text-green-700 hover:text-green-900" : "text-gray-400 hover:text-gray-600"}`}
                        title={
                          dataExcelRiwayat(r, pengaturan)
                            ? "Download ulang file Excel periode ini"
                            : "Riwayat lama: absen harian tidak tersimpan"
                        }
                      >
                        Excel
                      </button>
                      <button
                        onClick={() => cetakSlip(konfirmasi, r, pekerjaDB, pengaturan)}
                        className="text-emerald-700 hover:text-emerald-900 font-semibold"
                        title="Download slip gaji semua pekerja periode ini"
                      >
                        Slip Gaji
                      </button>
                      <button
                        onClick={async () => {
                          const ok = await konfirmasi({
                            judul: "Hapus riwayat?",
                            pesan: `Riwayat periode ${r.periode} akan dihapus. Slip gaji periode ini tidak bisa di-download lagi.`,
                            ok: "Hapus",
                            bahaya: true,
                          });
                          if (ok) {
                            onHapus(r.id);
                            toast(`Riwayat ${r.periode} dihapus.`, "info");
                          }
                        }}
                        className="text-red-600 hover:text-red-900 font-semibold"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {detail && (
            <div className="border-t p-4 bg-gray-50">
              <h3 className="font-bold text-gray-800">Detail {detail.periode}</h3>
              <p className="mb-2 text-xs text-gray-500">Klik nama pekerja untuk melihat rincian per tanggal.</p>
              <table className="min-w-full text-sm bg-white border">
                <thead className="bg-gray-100 text-xs text-gray-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Nama</th>
                    <th className="px-3 py-2 text-left">Unit</th>
                    <th className="px-3 py-2 text-right">Hari</th>
                    <th className="px-3 py-2 text-right">Lembur</th>
                    <th className="px-3 py-2 text-right">UM</th>
                    <th className="px-3 py-2 text-right">Jumlah</th>
                    <th className="px-3 py-2 text-center">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {detail.pekerja.map((p) => (
                    <Fragment key={p.nama}>
                      <tr className={pekerjaBuka === p.nama ? "bg-blue-50" : ""}>
                        <td className="px-3 py-1.5">
                          <button
                            onClick={() => setPekerjaBuka(pekerjaBuka === p.nama ? null : p.nama)}
                            className="text-left font-medium text-indigo-700 hover:text-indigo-900"
                            title="Lihat rincian per tanggal"
                          >
                            {pekerjaBuka === p.nama ? "▾" : "▸"} {p.nama}
                          </button>
                        </td>
                        <td className="px-3 py-1.5">{p.unit}</td>
                        <td className="px-3 py-1.5 text-right">{p.H}</td>
                        <td className="px-3 py-1.5 text-right">{p.L}</td>
                        <td className="px-3 py-1.5 text-right">{p.UM}</td>
                        <td className="px-3 py-1.5 text-right">{formatRupiah(p.jumlah)}</td>
                        <td className="px-3 py-1.5 text-center">
                          <button
                            onClick={() => cetakSlip(konfirmasi, detail, pekerjaDB, pengaturan, p.nama)}
                            className="text-emerald-700 hover:text-emerald-900 font-semibold text-xs"
                          >
                            Download
                          </button>
                        </td>
                      </tr>
                      {pekerjaBuka === p.nama && (
                        <tr>
                          <td colSpan={7} className="bg-gray-50 px-3 py-2">
                            <RincianHarian entri={detail} nama={p.nama} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-md overflow-x-auto">
          <p className="px-4 pt-3 text-xs text-gray-500">
            Jam lembur per pekerja, {tren.periode.length} periode terakhir (kiri = terlama).
          </p>
          <table className="min-w-full divide-y divide-gray-200 text-sm mt-2">
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-4 py-2 text-left">Nama</th>
                {tren.periode.map((p) => (
                  <th key={p.id} className="px-3 py-2 text-right whitespace-nowrap" title={p.periode}>
                    {ringkas(p)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {tren.baris.map((b) => {
                return (
                  <tr key={b.nama}>
                    <td className="px-4 py-1.5 whitespace-nowrap">
                      {b.nama} <span className="text-xs text-gray-400">{b.unit}</span>
                    </td>
                    {tren.periode.map((p) => {
                      const v = b.nilai[p.id];
                      return (
                        <td key={p.id} className="px-3 py-1.5 text-right">
                          {v ? (
                            <div className="flex items-center justify-end gap-2">
                              <div
                                className="h-2 rounded bg-blue-500"
                                style={{ width: `${Math.round(((v.L || 0) / maks) * 48)}px` }}
                              />
                              <span className="w-8 tabular-nums">{v.L}</span>
                            </div>
                          ) : (
                            <span className="text-gray-300">–</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
