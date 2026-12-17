import { useState } from "react";
import { DEFAULT_PENGATURAN } from "../utils/pengaturan";

const FIELDS = [
  { key: "namaPerusahaan", label: "Nama Perusahaan" },
  { key: "namaProyek", label: "Nama Proyek" },
  { key: "kota", label: "Kota (untuk tanggal tanda tangan)" },
  { key: "unitDefault", label: "Unit Kerja Default" },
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
  { key: "ttdPersonaliaNama", label: "TTD Personalia - Nama" },
  { key: "ttdPersonaliaJabatan", label: "TTD Personalia - Jabatan" },
  { key: "ttdLogistikNama", label: "TTD Logistik - Nama" },
  { key: "ttdLogistikJabatan", label: "TTD Logistik - Jabatan" },
  { key: "ttdKepalaNama", label: "TTD Kepala Workshop - Nama (boleh kosong)", optional: true },
  { key: "ttdKepalaJabatan", label: "TTD Kepala Workshop - Jabatan (boleh kosong)", optional: true },
  { key: "ttdManajerNama", label: "TTD Manajer - Nama" },
  { key: "ttdManajerJabatan", label: "TTD Manajer - Jabatan" },
];

export default function Pengaturan({ pengaturan, onSave }) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState(pengaturan);

  const buka = () => {
    setForm(pengaturan);
    setIsOpen(true);
  };

  const handleSimpan = (e) => {
    e.preventDefault();
    onSave(form);
    setIsOpen(false);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Pengaturan</h2>
        {!isOpen && (
          <button
            onClick={buka}
            className="px-4 py-2 bg-slate-600 text-white rounded hover:bg-slate-700 text-sm font-bold shadow"
          >
            Ubah Pengaturan
          </button>
        )}
      </div>
      <p className="text-sm text-gray-600 mt-1">
        Dipakai di Berita Acara dan Excel. Uang makan per porsi saat ini:{" "}
        <b>Rp {Number(pengaturan.nominalUM).toLocaleString("id-ID")}</b>.
      </p>

      {isOpen && (
        <form
          onSubmit={handleSimpan}
          className="bg-white p-6 rounded-lg shadow-md mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 border-t-4 border-slate-600"
        >
          {FIELDS.map(({ key, label, type, max, wide, optional, placeholder }) => (
            <div key={key} className={wide ? "md:col-span-2" : ""}>
              <label className="block text-sm font-medium text-gray-700">
                {label}
              </label>
              <input
                type={type || "text"}
                min={type === "number" ? 0 : undefined}
                max={max}
                step={type === "number" ? "any" : undefined}
                required={!optional}
                placeholder={placeholder}
                className="mt-1 p-2 w-full border rounded focus:ring-2 focus:ring-blue-500 outline-none"
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </div>
          ))}
          <div className="md:col-span-2 flex flex-wrap gap-3 mt-2">
            <button
              type="submit"
              className="flex-1 py-2 px-4 rounded text-white font-bold shadow bg-blue-600 hover:bg-blue-700"
            >
              Simpan Pengaturan
            </button>
            <button
              type="button"
              onClick={() => setForm(DEFAULT_PENGATURAN)}
              className="py-2 px-4 bg-amber-500 text-white rounded hover:bg-amber-600 font-medium"
            >
              Kembalikan Default
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="py-2 px-4 bg-gray-500 text-white rounded hover:bg-gray-600 font-medium"
            >
              Batal
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
