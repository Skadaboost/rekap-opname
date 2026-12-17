import { useCallback, useEffect, useState } from "react";
import FileUploader from "./components/FileUploader";
import MasterPekerja from "./components/MasterPekerja";
import DataGrid from "./components/DataGrid";
import Pengaturan from "./components/Pengaturan";
import Riwayat from "./components/Riwayat";
import { FORM_PEKERJA_KOSONG, loadPekerjaDB, savePekerjaDB } from "./utils/pekerja";
import { loadPengaturan, savePengaturan } from "./utils/pengaturan";
import { buildRekap, simpanAlasanBA } from "./utils/rekap";
import { labelPeriode, loadSesi, saveSesi } from "./utils/sesi";
import {
  buatEntriRiwayat,
  catatAlasanBARiwayat,
  loadRiwayat,
  saveRiwayat,
  upsertRiwayat,
} from "./utils/riwayat";
import { bacaBackup, buatBackup } from "./utils/backup";
import { useFeedback } from "./utils/feedback";
import LangkahKerja from "./components/LangkahKerja";

const TAB = [
  ["rekap", "Rekap"],
  ["master", "Master Pekerja"],
  ["riwayat", "Riwayat"],
  ["pengaturan", "Pengaturan"],
];

function App() {
  const { toast, konfirmasi, info } = useFeedback();
  const [tab, setTab] = useState("rekap");
  // Rekap yang sedang dikerjakan disimpan otomatis (lihat useEffect di bawah).
  const [sesi, setSesi] = useState(() => loadSesi());
  // State master, pengaturan & riwayat disimpan di sini agar semua komponen
  // langsung ikut berubah ketika salah satunya diubah.
  const [pekerjaDB, setPekerjaDB] = useState(() => loadPekerjaDB());
  const [pengaturan, setPengaturan] = useState(() => loadPengaturan());
  const [riwayat, setRiwayat] = useState(() => loadRiwayat());

  useEffect(() => {
    saveSesi(sesi);
  }, [sesi]);

  const updatePekerjaDB = (list) => {
    setPekerjaDB(list);
    savePekerjaDB(list);
  };

  const updatePengaturan = (data) => setPengaturan(savePengaturan(data));

  // Simpan ke browser dulu; bila gagal (penyimpanan penuh), state tidak diubah
  // agar tampilan tidak menunjukkan riwayat yang sebenarnya tidak tersimpan.
  const updateRiwayat = (list) => {
    try {
      saveRiwayat(list);
    } catch (error) {
      console.error(error);
      info({
        judul: "Riwayat gagal disimpan",
        pesan:
          "Penyimpanan browser penuh atau tidak bisa dipakai, jadi perubahan Riwayat tidak tersimpan.\n\n" +
          "Download Backup di tab Pengaturan, lalu hapus beberapa periode Riwayat yang lama dan coba lagi.",
      });
      return false;
    }
    setRiwayat(list);
    return true;
  };

  // --- Rekap ---
  const handleDataExtracted = (tokens, namaFile) => {
    const now = new Date().toISOString();
    setSesi({ ...buildRekap(tokens, pengaturan), namaFile, dibuat: now, diubah: now });
  };

  // Menerima daftar baru, atau fungsi (daftar lama -> daftar baru) agar
  // callback di tabel bisa stabil.
  const handleRekapChange = useCallback(
    (ubah) =>
      setSesi((s) => ({
        ...s,
        rekapData: typeof ubah === "function" ? ubah(s.rekapData) : ubah,
        diubah: new Date().toISOString(),
        diexport: false,
        diriwayat: false,
      })),
    [],
  );

  const handleReset = async () => {
    if (
      sesi?.rekapData?.length > 0 &&
      !sesi.diexport &&
      !sesi.diriwayat &&
      !(await konfirmasi({
        judul: "Tutup rekap ini?",
        pesan: `Rekap periode ${labelPeriode(sesi.tanggalList)} belum disimpan ke Riwayat (atau di-export ke Excel) sejak terakhir diubah. Perubahan (kartu Amano, edit manual) akan hilang.`,
        ok: "Tutup & Buang",
        bahaya: true,
      }))
    ) {
      return;
    }
    setSesi(null);
  };

  // Simpan rekap aktif ke Riwayat (periode yang sama ditimpa).
  // Hasil: "baru" / "diperbarui", atau null bila gagal disimpan.
  const simpanKeRiwayat = () => {
    const entri = buatEntriRiwayat(sesi.tanggalList, sesi.rekapData, pekerjaDB, pengaturan);
    const sudahAda = riwayat.some((r) => r.id === entri.id);
    if (!updateRiwayat(upsertRiwayat(riwayat, entri))) return null;
    setSesi((s) => ({ ...s, diriwayat: true }));
    return sudahAda ? "diperbarui" : "baru";
  };

  const handleExported = () => {
    setSesi((s) => ({ ...s, diexport: true }));
    return simpanKeRiwayat();
  };

  // Alasan Berita Acara disimpan ke rekap aktif (tanpa membatalkan status
  // "sudah di-export"), dan langsung ke Riwayat bila periode ini sudah ada.
  const handleBeritaAcara = (items) => {
    setSesi((s) => ({ ...s, rekapData: simpanAlasanBA(s.rekapData, items) }));
    const id = `${sesi.tanggalList[0]}_${sesi.tanggalList[sesi.tanggalList.length - 1]}`;
    if (riwayat.some((r) => r.id === id)) updateRiwayat(catatAlasanBARiwayat(riwayat, id, items));
  };

  // Simpan beberapa pekerja sekaligus (dari jendela "Lengkapi Data Pekerja"):
  // yang punya id diperbarui, yang belum ditambahkan.
  const handleSimpanPekerja = (daftar) => {
    const base = Date.now();
    const perId = new Map(daftar.filter((p) => p.id !== undefined).map((p) => [p.id, p]));
    const baru = daftar
      .filter((p) => p.id === undefined)
      .map((p, i) => ({ ...FORM_PEKERJA_KOSONG, ...p, id: base + i }));
    updatePekerjaDB([...pekerjaDB.map((p) => (perId.has(p.id) ? { ...p, ...perId.get(p.id) } : p)), ...baru]);
  };

  // --- Backup & restore (master + pengaturan + riwayat) ---
  const handleBackup = async () => {
    const { saveAs } = await import("file-saver");
    const data = buatBackup({ pekerja: pekerjaDB, pengaturan, riwayat });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const today = new Date().toISOString().split("T")[0];
    saveAs(blob, `Backup_Rekap_Opname_${today}.json`);
    toast("File backup didownload.");
  };

  const handleRestore = async (raw) => {
    const hasil = bacaBackup(raw);
    if (!hasil.valid) {
      await info({
        judul: "File backup tidak valid",
        pesan:
          "Pastikan Anda memilih file Backup (.json) yang benar." +
          (hasil.errors.length ? "\n\n" + hasil.errors.slice(0, 5).map((e) => `- ${e}`).join("\n") : ""),
      });
      return;
    }
    const isi = [`${hasil.pekerja.length} data pekerja (mengganti ${pekerjaDB.length} data saat ini)`];
    if (hasil.pengaturan) isi.push("pengaturan");
    if (hasil.riwayat) isi.push(`${hasil.riwayat.length} periode riwayat`);
    const pesan =
      `Data berikut akan DIGANTI dengan isi file backup:\n- ${isi.join("\n- ")}` +
      (hasil.errors.length
        ? `\n\n${hasil.errors.length} baris dilewati karena tidak valid:\n` +
          hasil.errors.slice(0, 5).map((e) => `- ${e}`).join("\n")
        : "");
    if (!(await konfirmasi({ judul: "Restore data?", pesan, ok: "Restore", bahaya: true }))) return;

    updatePekerjaDB(hasil.pekerja);
    if (hasil.pengaturan) updatePengaturan(hasil.pengaturan);
    if (hasil.riwayat) updateRiwayat(hasil.riwayat);
    toast("Data berhasil dipulihkan dari backup.");
  };

  const jumlahTab = { master: pekerjaDB.length, riwayat: riwayat.length };

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <header className="z-40 border-b bg-white/95 backdrop-blur md:sticky md:top-0">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 pt-3 md:flex-row md:items-end md:justify-between md:px-6">
          <div className="pb-1 md:pb-3">
            <h1 className="text-xl font-extrabold tracking-tight text-gray-900 md:text-2xl">Sistem Rekap Opname</h1>
            <p className="text-xs text-gray-500">
              {pengaturan.namaProyek} · absensi, upah, Berita Acara &amp; slip gaji dari PDF presensi
            </p>
          </div>
          <nav className="-mx-4 flex overflow-x-auto px-4 md:mx-0 md:px-0" aria-label="Menu utama">
            {TAB.map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                aria-current={tab === key ? "page" : undefined}
                className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors md:px-4 ${
                  tab === key
                    ? "border-blue-600 text-blue-700"
                    : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-800"
                }`}
              >
                {label}
                {key === "rekap" && sesi && !sesi.diexport && (
                  <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-amber-500 align-middle" title="Rekap belum di-export" />
                )}
                {jumlahTab[key] > 0 && (
                  <span className="ml-1.5 rounded-full bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">{jumlahTab[key]}</span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-3 pt-6 md:px-6">
        {tab === "rekap" &&
          (!sesi ? (
            <>
              <LangkahKerja aktif={1} />
              <FileUploader onDataExtracted={handleDataExtracted} />
            </>
          ) : (
            <DataGrid
              sesi={sesi}
              pekerjaDB={pekerjaDB}
              pengaturan={pengaturan}
              riwayat={riwayat}
              onRekapChange={handleRekapChange}
              onReset={handleReset}
              onSimpanPekerja={handleSimpanPekerja}
              onExported={handleExported}
              onSimpanRiwayat={simpanKeRiwayat}
              onBeritaAcara={handleBeritaAcara}
            />
          ))}
        {tab === "master" && <MasterPekerja pekerjaList={pekerjaDB} onChange={updatePekerjaDB} />}
        {tab === "riwayat" && (
          <Riwayat
            riwayat={riwayat}
            pekerjaDB={pekerjaDB}
            pengaturan={pengaturan}
            onHapus={(id) => updateRiwayat(riwayat.filter((r) => r.id !== id))}
          />
        )}
        {tab === "pengaturan" && (
          <Pengaturan
            key={JSON.stringify(pengaturan)}
            pengaturan={pengaturan}
            onSave={updatePengaturan}
            onBackup={handleBackup}
            onRestore={handleRestore}
          />
        )}
      </main>
    </div>
  );
}

export default App;
