import { useState } from "react";
import Modal from "./Modal";
import { FORM_PEKERJA_KOSONG } from "../utils/pekerja";

const INPUT =
  "w-full rounded border p-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500";

/**
 * Isi data beberapa pekerja sekaligus: yang belum ada di Master (nama dari PDF)
 * dan yang sudah ada tetapi upahnya masih 0.
 * baris: [{ nama, db? }]  ->  onSimpan([pekerja]) (db.id dipertahankan untuk yang sudah ada)
 */
export default function ModalPekerjaBaru({ baris, unitDefault, onTutup, onSimpan }) {
  const [isi, setIsi] = useState(() =>
    baris.map(({ nama, db }) => ({
      ...FORM_PEKERJA_KOSONG,
      unitKerja: unitDefault,
      ...db,
      nama: db?.nama || nama,
      upahHarian: Number(db?.upahHarian) || "",
      upahLembur: Number(db?.upahLembur) || "",
      statusUM: Boolean(db?.statusUM),
      baru: !db,
    })),
  );
  const [semua, setSemua] = useState({ unitKerja: unitDefault, upahHarian: "", upahLembur: "", statusUM: false });

  const ubah = (i, key, value) =>
    setIsi((list) => list.map((p, j) => (j === i ? { ...p, [key]: value } : p)));

  const terapkanSemua = () =>
    setIsi((list) =>
      list.map((p) => ({
        ...p,
        unitKerja: semua.unitKerja || p.unitKerja,
        upahHarian: semua.upahHarian !== "" ? semua.upahHarian : p.upahHarian,
        upahLembur: semua.upahLembur !== "" ? semua.upahLembur : p.upahLembur,
        statusUM: semua.statusUM,
      })),
    );

  const simpan = (e) => {
    e.preventDefault();
    onSimpan(
      isi.map(({ baru, ...p }) => ({
        ...p,
        id: baru ? undefined : p.id,
        unitKerja: String(p.unitKerja || unitDefault).trim(),
        jabatan: String(p.jabatan || "").trim(),
        upahHarian: Number(p.upahHarian) || 0,
        upahLembur: Number(p.upahLembur) || 0,
      })),
    );
  };

  const jumlahBaru = isi.filter((p) => p.baru).length;

  return (
    <Modal
      judul="Lengkapi Data Pekerja"
      subjudul={
        `${jumlahBaru > 0 ? `${jumlahBaru} pekerja baru dari PDF` : ""}` +
        `${jumlahBaru > 0 && jumlahBaru < isi.length ? " dan " : ""}` +
        `${isi.length - jumlahBaru > 0 ? `${isi.length - jumlahBaru} pekerja dengan upah 0` : ""}`
      }
      lebar="max-w-4xl"
      onTutup={onTutup}
      kaki={
        <>
          <span className="mr-auto self-center text-xs text-gray-500">
            Rekening bisa dilengkapi nanti di tab Master Pekerja.
          </span>
          <button
            type="button"
            onClick={onTutup}
            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
          >
            Batal
          </button>
          <button
            type="submit"
            form="form-pekerja-baru"
            className="rounded bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700"
          >
            Simpan ke Master
          </button>
        </>
      }
    >
      <div className="mb-4 rounded border border-blue-200 bg-blue-50 p-3">
        <p className="mb-2 text-xs font-semibold text-blue-900">
          Isi cepat untuk semua baris (kosongkan yang tidak ingin diubah):
        </p>
        <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-5">
          <input className={INPUT} aria-label="Unit kerja semua" placeholder="Unit kerja" value={semua.unitKerja}
            onChange={(e) => setSemua({ ...semua, unitKerja: e.target.value })} />
          <input className={INPUT} type="number" min="0" aria-label="Upah harian semua" placeholder="Upah harian"
            value={semua.upahHarian} onChange={(e) => setSemua({ ...semua, upahHarian: e.target.value })} />
          <input className={INPUT} type="number" min="0" aria-label="Upah lembur semua" placeholder="Lembur / jam"
            value={semua.upahLembur} onChange={(e) => setSemua({ ...semua, upahLembur: e.target.value })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={semua.statusUM} onChange={(e) => setSemua({ ...semua, statusUM: e.target.checked })} />
            Hak UM
          </label>
          <button type="button" onClick={terapkanSemua}
            className="col-span-2 rounded bg-blue-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-blue-700 sm:col-span-1">
            Terapkan
          </button>
        </div>
      </div>

      <form id="form-pekerja-baru" onSubmit={simpan} className="space-y-3">
        <div className="hidden grid-cols-[1.3fr_1fr_1fr_1fr_1fr_auto] gap-2 text-xs font-semibold uppercase text-gray-500 sm:grid">
          <span>Nama</span>
          <span>Unit kerja</span>
          <span>Jabatan</span>
          <span>Upah harian (Rp)</span>
          <span>Lembur (Rp/jam)</span>
          <span>UM</span>
        </div>
        {isi.map((p, i) => (
          <div key={p.nama} className="rounded border p-3 sm:grid sm:grid-cols-[1.3fr_1fr_1fr_1fr_1fr_auto] sm:items-center sm:gap-2 sm:border-0 sm:border-b sm:p-0 sm:pb-3">
            <div className="mb-2 font-semibold text-gray-900 sm:mb-0">
              {p.nama}
              <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${p.baru ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600"}`}>
                {p.baru ? "BARU" : "UPAH 0"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:contents">
              <input className={INPUT} aria-label={`Unit kerja ${p.nama}`} placeholder="Unit kerja" required
                value={p.unitKerja} onChange={(e) => ubah(i, "unitKerja", e.target.value)} />
              <input className={INPUT} aria-label={`Jabatan ${p.nama}`} placeholder="Jabatan (opsional)"
                value={p.jabatan || ""} onChange={(e) => ubah(i, "jabatan", e.target.value)} />
              <input className={INPUT} type="number" min="1" required aria-label={`Upah harian ${p.nama}`} placeholder="Upah harian"
                value={p.upahHarian} onChange={(e) => ubah(i, "upahHarian", e.target.value)} />
              <input className={INPUT} type="number" min="0" required aria-label={`Upah lembur ${p.nama}`} placeholder="Lembur / jam"
                value={p.upahLembur} onChange={(e) => ubah(i, "upahLembur", e.target.value)} />
              <label className="col-span-2 flex items-center gap-2 text-sm sm:col-span-1">
                <input type="checkbox" checked={p.statusUM} onChange={(e) => ubah(i, "statusUM", e.target.checked)} />
                <span className="sm:sr-only">Hak UM</span>
              </label>
            </div>
          </div>
        ))}
      </form>
    </Modal>
  );
}
