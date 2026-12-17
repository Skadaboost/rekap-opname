import { useState } from "react";
import Modal from "./Modal";
import { FORM_PEKERJA_KOSONG, normalizeNama } from "../utils/pekerja";
import { useFeedback } from "../utils/feedback";

const INPUT =
  "mt-1 p-2 w-full border rounded focus:ring-2 focus:ring-blue-500 outline-none";
const rupiah = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");

function Isian({ label, catatan, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-sm font-medium text-gray-700">
        {label} {catatan && <span className="font-normal text-gray-400">{catatan}</span>}
      </span>
      {children}
    </label>
  );
}

function FormPekerja({ awal, judul, onSimpan, onTutup }) {
  const [form, setForm] = useState(awal);
  const ubah = (key) => (e) =>
    setForm({ ...form, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  return (
    <Modal
      judul={judul}
      onTutup={onTutup}
      kaki={
        <>
          <button
            type="button"
            onClick={onTutup}
            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
          >
            Batal
          </button>
          <button
            type="submit"
            form="form-pekerja"
            className="rounded bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700"
          >
            Simpan
          </button>
        </>
      }
    >
      <form
        id="form-pekerja"
        onSubmit={(e) => {
          e.preventDefault();
          onSimpan(form);
        }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <Isian label="Nama Pekerja" catatan="(sama persis dengan di PDF)" className="sm:col-span-2">
          <input type="text" required autoFocus className={INPUT} value={form.nama} onChange={ubah("nama")} />
        </Isian>
        <Isian label="Unit Kerja">
          <input type="text" className={INPUT} value={form.unitKerja} onChange={ubah("unitKerja")} />
        </Isian>
        <Isian label="Jabatan" catatan="(opsional)">
          <input
            type="text"
            className={INPUT}
            placeholder="mis. OB, Checker"
            value={form.jabatan || ""}
            onChange={ubah("jabatan")}
          />
        </Isian>
        <Isian label="Upah Harian (Rp)">
          <input type="number" min="0" required className={INPUT} value={form.upahHarian} onChange={ubah("upahHarian")} />
        </Isian>
        <Isian label="Upah Lembur (Rp/Jam)">
          <input type="number" min="0" required className={INPUT} value={form.upahLembur} onChange={ubah("upahLembur")} />
        </Isian>
        <label className="flex items-center gap-2 sm:col-span-2">
          <input type="checkbox" className="h-4 w-4 rounded" checked={form.statusUM} onChange={ubah("statusUM")} />
          <span className="text-sm font-medium text-gray-700">Berhak mendapat Uang Makan (UM)</span>
        </label>
        <div className="grid grid-cols-1 gap-4 border-t pt-4 sm:col-span-2 sm:grid-cols-3">
          <Isian label="Nama Bank">
            <input type="text" className={INPUT} value={form.bank} onChange={ubah("bank")} />
          </Isian>
          <Isian label="No. Rekening">
            <input type="text" inputMode="numeric" className={INPUT} value={form.rekening} onChange={ubah("rekening")} />
          </Isian>
          <Isian label="Atas Nama">
            <input type="text" className={INPUT} value={form.atasNama} onChange={ubah("atasNama")} />
          </Isian>
        </div>
      </form>
    </Modal>
  );
}

export default function MasterPekerja({ pekerjaList, onChange }) {
  const { toast, konfirmasi, info } = useFeedback();
  // null = tertutup; { id: null } = tambah baru; { id, ... } = edit
  const [form, setForm] = useState(null);
  const [cari, setCari] = useState("");

  const handleSimpan = async (formData) => {
    const editingId = form.id ?? null;
    const dataBaru = {
      ...formData,
      nama: formData.nama.trim(),
      unitKerja: formData.unitKerja.trim() || "WORKSHOP",
      jabatan: (formData.jabatan || "").trim(),
      upahHarian: Number(formData.upahHarian) || 0,
      upahLembur: Number(formData.upahLembur) || 0,
    };

    // Nama dipakai untuk mencocokkan data PDF, jadi tidak boleh ganda.
    const duplikat = pekerjaList.find(
      (p) => p.id !== editingId && normalizeNama(p.nama) === normalizeNama(dataBaru.nama),
    );
    if (duplikat) {
      await info({
        judul: "Nama sudah terdaftar",
        pesan:
          `Nama "${dataBaru.nama}" sudah terdaftar di unit ${duplikat.unitKerja}. ` +
          "Gunakan nama yang berbeda atau edit data yang sudah ada.",
      });
      return;
    }

    onChange(
      editingId !== null
        ? pekerjaList.map((p) => (p.id === editingId ? { ...dataBaru, id: editingId } : p))
        : [...pekerjaList, { ...dataBaru, id: Date.now() }],
    );
    toast(editingId !== null ? `Data ${dataBaru.nama} diperbarui.` : `${dataBaru.nama} ditambahkan.`);
    setForm(null);
  };

  const handleEdit = (pekerja) =>
    setForm({
      ...FORM_PEKERJA_KOSONG,
      ...pekerja,
      upahHarian: pekerja.upahHarian ?? "",
      upahLembur: pekerja.upahLembur ?? "",
      statusUM: Boolean(pekerja.statusUM),
    });

  const handleHapus = async (pekerja) => {
    const ok = await konfirmasi({
      judul: "Hapus pekerja?",
      pesan: `${pekerja.nama} (${pekerja.unitKerja}) akan dihapus dari Master Pekerja.`,
      ok: "Hapus",
      bahaya: true,
    });
    if (!ok) return;
    onChange(pekerjaList.filter((p) => p.id !== pekerja.id));
    toast(`${pekerja.nama} dihapus.`, "info");
  };

  const kunci = normalizeNama(cari);
  const daftar = [...pekerjaList]
    .filter(
      (p) =>
        !kunci ||
        [p.nama, p.unitKerja, p.jabatan, p.bank, p.rekening, p.atasNama].some((v) =>
          normalizeNama(v).includes(kunci),
        ),
    )
    .sort(
      (a, b) =>
        (a.unitKerja || "").localeCompare(b.unitKerja || "", "id", { sensitivity: "base" }) ||
        (a.nama || "").localeCompare(b.nama || "", "id", { sensitivity: "base" }),
    );
  const belumLengkap = (p) => !Number(p.upahHarian);

  const aksi = (p) => (
    <div className="flex gap-4 text-sm font-semibold">
      <button onClick={() => handleEdit(p)} className="text-indigo-600 hover:text-indigo-900">
        Edit
      </button>
      <button onClick={() => handleHapus(p)} className="text-red-600 hover:text-red-900">
        Hapus
      </button>
    </div>
  );

  return (
    <section id="master-pekerja">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Master Pekerja</h2>
          <p className="text-sm text-gray-600">
            {pekerjaList.length} pekerja terdaftar. Nama harus sama dengan nama di PDF presensi.
          </p>
        </div>
        <button
          onClick={() => setForm({ ...FORM_PEKERJA_KOSONG, id: null })}
          className="rounded bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow hover:bg-blue-700"
        >
          + Tambah Pekerja
        </button>
      </div>

      {pekerjaList.length > 0 && (
        <input
          type="search"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder="Cari nama, unit, jabatan, atau rekening…"
          aria-label="Cari pekerja"
          className="mb-3 w-full rounded border bg-white p-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 sm:max-w-sm"
        />
      )}

      {pekerjaList.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed bg-white p-8 text-center text-sm text-gray-500">
          Belum ada data pekerja. Klik <b>+ Tambah Pekerja</b>, atau pulihkan dari file backup di tab
          Pengaturan.
        </div>
      ) : daftar.length === 0 ? (
        <div className="rounded-lg bg-white p-6 text-center text-sm text-gray-500 shadow">
          Tidak ada pekerja yang cocok dengan “{cari}”.
        </div>
      ) : (
        <>
          {/* Layar lebar: tabel */}
          <div className="hidden overflow-x-auto rounded-lg bg-white shadow md:block">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3">Nama</th>
                  <th className="px-5 py-3">Unit / Jabatan</th>
                  <th className="px-5 py-3 text-right">Upah / Lembur</th>
                  <th className="px-5 py-3 text-center">Hak UM</th>
                  <th className="px-5 py-3">Rekening</th>
                  <th className="px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {daftar.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium text-gray-900">
                      {p.nama}
                      {belumLengkap(p) && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          UPAH BELUM DIISI
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-semibold text-blue-700">{p.unitKerja}</span>
                      {p.jabatan && <span className="text-gray-500"> · {p.jabatan}</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums">
                      {rupiah(p.upahHarian)}
                      <div className="text-xs text-gray-500">{rupiah(p.upahLembur)}/jam</div>
                    </td>
                    <td className="px-5 py-3 text-center">
                      <span
                        className={`rounded-full px-2 text-xs font-semibold leading-5 ${p.statusUM ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"}`}
                      >
                        {p.statusUM ? "Ya" : "Tidak"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-600">
                      {p.bank ? `${p.bank} - ${p.rekening}` : "-"}
                      {p.atasNama && <div className="text-xs text-gray-400">a/n {p.atasNama}</div>}
                    </td>
                    <td className="px-5 py-3">{aksi(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* HP: kartu */}
          <div className="space-y-2 md:hidden">
            {daftar.map((p) => (
              <div key={p.id} className="rounded-lg bg-white p-4 shadow">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-gray-900">{p.nama}</div>
                    <div className="text-xs text-gray-500">
                      <span className="font-semibold text-blue-700">{p.unitKerja}</span>
                      {p.jabatan && ` · ${p.jabatan}`} · UM {p.statusUM ? "Ya" : "Tidak"}
                    </div>
                  </div>
                  {aksi(p)}
                </div>
                <div className="mt-2 text-sm text-gray-700">
                  {belumLengkap(p) ? (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-800">
                      UPAH BELUM DIISI
                    </span>
                  ) : (
                    <>
                      {rupiah(p.upahHarian)}/hari · {rupiah(p.upahLembur)}/jam
                    </>
                  )}
                </div>
                {p.bank && (
                  <div className="mt-1 text-xs text-gray-500">
                    {p.bank} - {p.rekening}
                    {p.atasNama && ` a/n ${p.atasNama}`}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {form && (
        <FormPekerja
          key={form.id ?? "baru"}
          awal={form}
          judul={form.id !== null ? `Edit ${form.nama}` : "Tambah Pekerja"}
          onSimpan={handleSimpan}
          onTutup={() => setForm(null)}
        />
      )}
    </section>
  );
}
