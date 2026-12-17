import { useEffect, useState } from "react";
import FileUploader from "./components/FileUploader";
import MasterPekerja from "./components/MasterPekerja";
import DataGrid from "./components/DataGrid";
import Pengaturan from "./components/Pengaturan";
import Riwayat from "./components/Riwayat";
import { FORM_PEKERJA_KOSONG, loadPekerjaDB, savePekerjaDB } from "./utils/pekerja";
import { loadPengaturan, savePengaturan } from "./utils/pengaturan";
import { buildRekap } from "./utils/rekap";
import { labelPeriode, loadSesi, saveSesi } from "./utils/sesi";
import {
  buatEntriRiwayat,
  loadRiwayat,
  saveRiwayat,
  upsertRiwayat,
} from "./utils/riwayat";
import { bacaBackup, buatBackup } from "./utils/backup";

function App() {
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

  const updateRiwayat = (list) => {
    setRiwayat(list);
    saveRiwayat(list);
  };

  // --- Rekap ---
  const handleDataExtracted = (tokens, namaFile) => {
    const now = new Date().toISOString();
    setSesi({ ...buildRekap(tokens, pengaturan), namaFile, dibuat: now, diubah: now });
  };

  const handleRekapChange = (rekapData) =>
    setSesi((s) => ({ ...s, rekapData, diubah: new Date().toISOString(), diexport: false }));

  const handleReset = () => {
    if (
      sesi?.rekapData?.length > 0 &&
      !sesi.diexport &&
      !window.confirm(
        `Rekap periode ${labelPeriode(sesi.tanggalList)} belum di-export ke Excel sejak terakhir diubah.\n\nTutup dan buang rekap ini?`,
      )
    ) {
      return;
    }
    setSesi(null);
  };

  const handleExported = () => {
    updateRiwayat(
      upsertRiwayat(
        riwayat,
        buatEntriRiwayat(sesi.tanggalList, sesi.rekapData, pekerjaDB, pengaturan),
      ),
    );
    setSesi((s) => ({ ...s, diexport: true }));
  };

  const handleTambahPekerja = (namaList) => {
    const base = Date.now();
    const baru = namaList.map((nama, i) => ({
      ...FORM_PEKERJA_KOSONG,
      id: base + i,
      nama,
      unitKerja: pengaturan.unitDefault,
      upahHarian: 0,
      upahLembur: 0,
    }));
    updatePekerjaDB([...pekerjaDB, ...baru]);
    alert(
      `${baru.length} pekerja ditambahkan ke Master Pekerja.\n\n` +
        "Lengkapi upah harian, upah lembur, hak UM, dan rekening lewat tombol Edit di Master Pekerja.",
    );
    document.getElementById("master-pekerja")?.scrollIntoView({ behavior: "smooth" });
  };

  // --- Backup & restore (master + pengaturan + riwayat) ---
  const handleBackup = async () => {
    const { saveAs } = await import("file-saver");
    const data = buatBackup({ pekerja: pekerjaDB, pengaturan, riwayat });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const today = new Date().toISOString().split("T")[0];
    saveAs(blob, `Backup_Rekap_Opname_${today}.json`);
  };

  const handleRestore = (raw) => {
    const hasil = bacaBackup(raw);
    if (hasil.pekerja.length === 0) {
      alert(
        "Format file tidak valid. Pastikan Anda mengunggah file Backup (.json) yang benar." +
          (hasil.errors.length ? "\n\n" + hasil.errors.slice(0, 5).join("\n") : ""),
      );
      return;
    }
    const isi = [`${hasil.pekerja.length} data pekerja (mengganti ${pekerjaDB.length} data saat ini)`];
    if (hasil.pengaturan) isi.push("pengaturan");
    if (hasil.riwayat) isi.push(`${hasil.riwayat.length} periode riwayat`);
    const pesan =
      `Restore akan MENGGANTI:\n- ${isi.join("\n- ")}` +
      (hasil.errors.length
        ? `\n\n${hasil.errors.length} baris dilewati karena tidak valid:\n` +
          hasil.errors.slice(0, 5).join("\n")
        : "") +
      "\n\nLanjutkan?";
    if (!window.confirm(pesan)) return;

    updatePekerjaDB(hasil.pekerja);
    if (hasil.pengaturan) updatePengaturan(hasil.pengaturan);
    if (hasil.riwayat) updateRiwayat(hasil.riwayat);
    alert("Data berhasil dipulihkan (Restore)!");
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <header className="max-w-[95%] xl:max-w-7xl mx-auto px-6 mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
          Sistem Rekap Opname
        </h1>
        <p className="text-gray-600 mt-2 font-medium">
          Konversi PDF Presensi ke format Excel secara otomatis.
        </p>
      </header>

      <main className="max-w-[95%] xl:max-w-7xl mx-auto px-2 md:px-6">
        {!sesi ? (
          <FileUploader onDataExtracted={handleDataExtracted} />
        ) : (
          <DataGrid
            sesi={sesi}
            pekerjaDB={pekerjaDB}
            pengaturan={pengaturan}
            onRekapChange={handleRekapChange}
            onReset={handleReset}
            onTambahPekerja={handleTambahPekerja}
            onExported={handleExported}
          />
        )}

        <MasterPekerja
          pekerjaList={pekerjaDB}
          onChange={updatePekerjaDB}
          onBackup={handleBackup}
          onRestore={handleRestore}
        />
        <Riwayat
          riwayat={riwayat}
          pekerjaDB={pekerjaDB}
          pengaturan={pengaturan}
          onHapus={(id) => updateRiwayat(riwayat.filter((r) => r.id !== id))}
        />
        <Pengaturan pengaturan={pengaturan} onSave={updatePengaturan} />
      </main>
    </div>
  );
}

export default App;
