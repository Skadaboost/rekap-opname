import { useState } from "react";
import FileUploader from "./components/FileUploader";
import MasterPekerja from "./components/MasterPekerja";
import DataGrid from "./components/DataGrid";
import Pengaturan from "./components/Pengaturan";
import { loadPekerjaDB, savePekerjaDB } from "./utils/pekerja";
import { loadPengaturan, savePengaturan } from "./utils/pengaturan";

function App() {
  const [rawPdfData, setRawPdfData] = useState(null);
  // State master & pengaturan disimpan di sini agar tabel rekap
  // langsung ikut berubah ketika master pekerja / pengaturan diubah.
  const [pekerjaDB, setPekerjaDB] = useState(() => loadPekerjaDB());
  const [pengaturan, setPengaturan] = useState(() => loadPengaturan());

  const updatePekerjaDB = (list) => {
    setPekerjaDB(list);
    savePekerjaDB(list);
  };

  const updatePengaturan = (data) => {
    setPengaturan(savePengaturan(data));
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
        {!rawPdfData ? (
          <FileUploader onDataExtracted={setRawPdfData} />
        ) : (
          <DataGrid
            rawTextData={rawPdfData}
            pekerjaDB={pekerjaDB}
            pengaturan={pengaturan}
            onReset={() => setRawPdfData(null)}
          />
        )}

        <MasterPekerja pekerjaList={pekerjaDB} onChange={updatePekerjaDB} />
        <Pengaturan pengaturan={pengaturan} onSave={updatePengaturan} />
      </main>
    </div>
  );
}

export default App;
