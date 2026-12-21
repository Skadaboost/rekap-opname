import { useRef, useState } from "react";
import { DEFAULT_PENGATURAN } from "../utils/pengaturan";
import { useFeedback } from "../utils/feedback";

const GRUP = [
  {
    judul: "Perusahaan & Proyek",
    fields: [
      { key: "namaPerusahaan", label: "Nama Perusahaan" },
      { key: "namaProyek", label: "Nama Proyek" },
      { key: "kota", label: "Kota (untuk tanggal tanda tangan)" },
      { key: "unitDefault", label: "Unit Kerja Default" },
    ],
  },
  {
    judul: "Perhitungan",
    fields: [
      { key: "nominalUM", label: "Nominal Uang Makan (Rp/Porsi)", type: "number" },
      {
        key: "batasScanMasuk",
        label: "Scan tunggal sebelum jam ini = jam masuk (0-23)",
        type: "number",
        max: 23,
      },
      {
        key: "batasShiftMalam",
        label: "Jam masuk mulai jam ini = shift malam, lembur diisi manual (0-23)",
        type: "number",
        max: 23,
      },
      {
        key: "toleransiTerlambat",
        label: "Toleransi terlambat masuk (menit). Masuk sampai 08.00 + toleransi dianggap 08.00",
        type: "number",
        max: 240,
      },
      {
        key: "batasLemburHarian",
        label: "Peringatan jika lembur lebih dari ... jam/hari",
        type: "number",
        max: 24,
      },
      {
        key: "batasHariBeruntun",
        label: "... selama berapa hari kerja berturut-turut (0 = matikan)",
        type: "number",
        max: 31,
      },
      {
        key: "hariLibur",
        label: "Tanggal libur (dd-mm-yyyy, pisahkan koma). Hari Minggu otomatis.",
        wide: true,
        optional: true,
        placeholder: "25-12-2026, 01-01-2027",
      },
    ],
  },
  {
    judul: "Cek Peraturan Ketenagakerjaan",
    keterangan:
      "Hanya untuk fitur Cek Peraturan (informasi). Tidak mengubah perhitungan upah, Excel, maupun slip gaji.",
    fields: [
      {
        key: "hariKerjaSeminggu",
        label: "Sistem hari kerja",
        options: [
          [6, "6 hari/minggu (upah sebulan = upah harian × 25)"],
          [5, "5 hari/minggu (upah sebulan = upah harian × 21)"],
        ],
      },
      { key: "umk", label: "UMK bulanan (Rp, 0 = tidak dicek)", type: "number" },
    ],
  },
  {
    judul: "Tanda Tangan",
    fields: [
      { key: "ttdPersonaliaNama", label: "Personalia - Nama" },
      { key: "ttdPersonaliaJabatan", label: "Personalia - Jabatan" },
      { key: "ttdLogistikNama", label: "Logistik - Nama" },
      { key: "ttdLogistikJabatan", label: "Logistik - Jabatan" },
      { key: "ttdKepalaNama", label: "Kepala Workshop - Nama (boleh kosong)", optional: true },
      { key: "ttdKepalaJabatan", label: "Kepala Workshop - Jabatan (boleh kosong)", optional: true },
      { key: "ttdManajerNama", label: "Manajer - Nama" },
      { key: "ttdManajerJabatan", label: "Manajer - Jabatan" },
    ],
  },
];

const sama = (a, b) => Object.keys(DEFAULT_PENGATURAN).every((k) => String(a[k]) === String(b[k]));

export default function Pengaturan({ pengaturan, onSave, onBackup, onRestore }) {
  const { toast, konfirmasi, info } = useFeedback();
  const [form, setForm] = useState(pengaturan);
  const fileRef = useRef(null);
  const berubah = !sama(form, pengaturan);

  const handleSimpan = (e) => {
    e.preventDefault();
    onSave(form);
    toast("Pengaturan disimpan.");
  };

  const handleDefault = async () => {
    const ok = await konfirmasi({
      judul: "Kembalikan pengaturan default?",
      pesan: "Isian di form akan diganti nilai bawaan. Perubahan baru tersimpan setelah Anda klik Simpan.",
      ok: "Kembalikan Default",
    });
    if (ok) setForm(DEFAULT_PENGATURAN);
  };

  const handleImport = (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        onRestore(JSON.parse(e.target.result));
      } catch {
        info({
          judul: "File tidak bisa dibaca",
          pesan: "Pastikan file backup (.json) yang dipilih benar dan tidak rusak.",
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Pengaturan</h2>
        <p className="text-sm text-gray-600">Dipakai di perhitungan, Berita Acara, slip gaji, dan Excel.</p>
      </div>

      <form onSubmit={handleSimpan} className="space-y-6">
        {GRUP.map((g) => (
          <fieldset key={g.judul} className="rounded-lg bg-white p-5 shadow">
            <legend className="sr-only">{g.judul}</legend>
            <h3 className={`font-bold text-gray-800 ${g.keterangan ? "" : "mb-3"}`}>{g.judul}</h3>
            {g.keterangan && <p className="mb-3 mt-0.5 text-xs text-gray-500">{g.keterangan}</p>}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {g.fields.map(({ key, label, type, max, wide, optional, placeholder, options }) => (
                <label key={key} className={`block ${wide ? "md:col-span-2" : ""}`}>
                  <span className="block text-sm font-medium text-gray-700">{label}</span>
                  {options ? (
                    <select
                      className="mt-1 w-full rounded border bg-white p-2 outline-none focus:ring-2 focus:ring-blue-500"
                      value={form[key]}
                      onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                    >
                      {options.map(([v, teks]) => (
                        <option key={v} value={v}>
                          {teks}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={type || "text"}
                      min={type === "number" ? 0 : undefined}
                      max={max}
                      step={type === "number" ? "any" : undefined}
                      required={!optional}
                      placeholder={placeholder}
                      className="mt-1 w-full rounded border p-2 outline-none focus:ring-2 focus:ring-blue-500"
                      value={form[key]}
                      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    />
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <div className="sticky bottom-0 -mx-2 flex flex-wrap items-center gap-3 rounded-lg border bg-white/95 p-3 shadow-lg backdrop-blur">
          <button
            type="submit"
            disabled={!berubah}
            className="rounded bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            Simpan Pengaturan
          </button>
          {berubah && (
            <button
              type="button"
              onClick={() => setForm(pengaturan)}
              className="rounded border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              Batalkan Perubahan
            </button>
          )}
          <button
            type="button"
            onClick={handleDefault}
            className="ml-auto text-sm font-semibold text-amber-700 hover:underline"
          >
            Kembalikan Default
          </button>
          {berubah && <span className="w-full text-xs text-amber-700">Ada perubahan yang belum disimpan.</span>}
        </div>
      </form>

      <div className="rounded-lg bg-white p-5 shadow">
        <h3 className="font-bold text-gray-800">Backup &amp; Restore</h3>
        <p className="mb-3 mt-1 text-sm text-gray-600">
          Satu file berisi Master Pekerja, pengaturan, dan Riwayat Rekap. Simpan secara berkala,
          karena data aplikasi hanya tersimpan di browser ini.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={onBackup}
            className="rounded bg-slate-700 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
          >
            Download Backup
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="rounded border border-slate-400 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Restore dari File…
          </button>
          <input type="file" accept=".json" ref={fileRef} onChange={handleImport} className="hidden" />
        </div>
      </div>
    </section>
  );
}
