// Satu baris pekerja di tabel rekap (layar lebar) dan kartunya (HP).
// Dibungkus memo: saat satu sel diketik, hanya baris pekerja itu yang
// digambar ulang, bukan seluruh tabel.
import { Fragment, memo } from "react";
import { STATUS, hitungTotal } from "../utils/rekap";
import { infoHari, stickyKanan } from "../utils/tabelRekap";

const warnaSel = (pekerja, tgl, jenis) => {
  const hari = pekerja.absen[tgl];
  if (hari?.status === STATUS.KARTU_AMANO) return "bg-teal-100";
  if (pekerja.tglBermasalah.includes(tgl)) return "bg-red-100";
  if (hari?.status === STATUS.SHIFT_MALAM) return "bg-amber-100";
  if (jenis) return "bg-gray-200";
  return "";
};

const kelasDiedit = (hari, f) =>
  hari?.diedit && hari.asli && (hari[f] || 0) !== hari.asli[f] ? "!text-purple-700 font-bold" : "";

function InputSel({ pekerja, tgl, field, lebih, onUbah, onPilih, extra = "" }) {
  const hari = pekerja.absen[tgl];
  const lembur = field === "L";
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
      onFocus={() => onPilih(pekerja.nama, tgl)}
      onChange={(e) => onUbah(pekerja.nama, tgl, field, e.target.value)}
    />
  );
}

// Props sengaja berupa nilai/objek yang stabil (lihat DataGrid) agar memo efektif.
export const BarisTabel = memo(function BarisTabel({
  pekerja,
  tanggalList,
  jenisPerTanggal,
  db,
  unit,
  hakUM,
  hariMelebihi,
  selTgl,
  onUbah,
  onPilih,
  onBA,
}) {
  const total = hitungTotal(pekerja, tanggalList, hakUM);
  const dipilih = selTgl !== null;
  const bermasalah = pekerja.tglBermasalah.length;
  return (
    // relative z-0: tiap baris jadi lapisan gambar sendiri, jadi browser cukup
    // menggambar ulang baris yang berubah (bukan seluruh tabel).
    <tr className="group relative z-0">
      <td
        className={`sticky left-0 z-10 whitespace-nowrap border-b border-r px-3 py-1.5 font-semibold text-gray-900 ${dipilih ? "bg-blue-50" : "bg-white group-hover:bg-blue-50"}`}
        title={db ? `Unit: ${unit}` : "Belum terdaftar di Master Pekerja"}
      >
        {pekerja.nama}
        {!db && <span className="ml-1 text-amber-600" aria-label="belum di Master">⚠</span>}
        <div className="text-[11px] font-normal text-gray-500">{db ? unit : "Belum di Master"}</div>
      </td>
      {tanggalList.map((tgl) => {
        const warna = warnaSel(pekerja, tgl, jenisPerTanggal[tgl]);
        const aktif = selTgl === tgl ? "ring-2 ring-inset ring-blue-400" : "";
        const sel = { pekerja, tgl, onUbah, onPilih };
        return (
          <Fragment key={tgl}>
            <td className={`border-b border-r p-0 text-center ${warna} ${aktif}`}>
              <InputSel {...sel} field="H" />
            </td>
            <td className={`border-b border-r p-0 text-center ${warna || "bg-blue-50/30"} ${aktif}`}>
              <InputSel {...sel} field="L" lebih={hariMelebihi.includes(tgl)} />
            </td>
          </Fragment>
        );
      })}
      <td {...stickyKanan("hari", "border-b border-l-2 border-l-yellow-300 bg-yellow-50 text-center font-bold")}>{total.H}</td>
      <td {...stickyKanan("lembur", "border-b bg-yellow-50 text-center font-bold text-blue-700")}>{total.L}</td>
      <td {...stickyKanan("um", "border-b bg-yellow-50 text-center font-bold text-green-700")}>{total.UM}</td>
      <td {...stickyKanan("ba", "border-b border-l bg-white text-center")}>
        <button
          onClick={() => onBA(pekerja, unit)}
          className={`rounded px-2 py-1 text-xs font-bold ${
            bermasalah > 0 ? "bg-red-100 text-red-700 hover:bg-red-200" : "text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          }`}
          title={bermasalah > 0 ? `${bermasalah} tanggal bermasalah` : "Tidak ada absen bermasalah"}
        >
          Buat{bermasalah > 0 ? ` (${bermasalah})` : ""}
        </button>
      </td>
    </tr>
  );
});

export const KartuPekerja = memo(function KartuPekerja({
  pekerja,
  tanggalList,
  jenisPerTanggal,
  db,
  unit,
  hakUM,
  hariMelebihi,
  buka,
  onToggle,
  onUbah,
  onPilih,
  onBA,
}) {
  const total = hitungTotal(pekerja, tanggalList, hakUM);
  return (
    <div className="rounded-lg bg-white shadow">
      <button
        onClick={() => onToggle(pekerja.nama)}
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
              const [judul, ...ket] = infoHari(pekerja.absen[tgl], tgl, jenisPerTanggal[tgl]);
              const sel = { pekerja, tgl, onUbah, onPilih, extra: "rounded border bg-white/70" };
              return (
                <li
                  key={tgl}
                  className={`-mx-4 flex items-center gap-2 px-4 py-2 ${warnaSel(pekerja, tgl, jenisPerTanggal[tgl])}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-gray-900">{judul}</div>
                    <div className="truncate text-xs text-gray-600">{ket.join(" · ")}</div>
                  </div>
                  <label className="flex items-center gap-1 text-xs text-gray-500">
                    H <InputSel {...sel} field="H" />
                  </label>
                  <label className="flex items-center gap-1 text-xs text-gray-500">
                    L <InputSel {...sel} field="L" lebih={hariMelebihi.includes(tgl)} />
                  </label>
                </li>
              );
            })}
          </ul>
          <button
            onClick={() => onBA(pekerja, unit)}
            className="mt-3 w-full rounded border border-red-300 bg-red-50 py-2 text-sm font-bold text-red-700"
          >
            Buat Berita Acara
          </button>
        </div>
      )}
    </div>
  );
});
