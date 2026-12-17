import { useRef, useState } from "react";

// pdf.js cukup besar, jadi baru dimuat saat file dipilih.
const loadPdfJs = async () => {
  const [pdfjsLib, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjsLib;
};

export default function FileUploader({ onDataExtracted }) {
  const [proses, setProses] = useState(""); // teks status saat memproses
  const [errorMsg, setErrorMsg] = useState("");
  const [seret, setSeret] = useState(false);
  const inputRef = useRef(null);
  const sibuk = proses !== "";

  const prosesFile = async (file) => {
    if (!file || sibuk) return;
    const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!pdf) {
      setErrorMsg(`"${file.name}" bukan file PDF. Pilih laporan presensi berformat .pdf.`);
      return;
    }

    setErrorMsg("");
    setProses(`Membuka ${file.name}…`);
    try {
      const pdfjsLib = await loadPdfJs();
      const data = new Uint8Array(await file.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data }).promise;

      const fullTextArray = [];
      for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
        setProses(`Membaca halaman ${pageNum} dari ${doc.numPages}…`);
        const page = await doc.getPage(pageNum);
        const textContent = await page.getTextContent();
        textContent.items.forEach((item) => {
          const str = typeof item.str === "string" ? item.str.trim() : "";
          if (str !== "") fullTextArray.push(str);
        });
      }

      if (fullTextArray.length === 0) {
        throw new Error("PDF tidak berisi teks (kemungkinan hasil scan/gambar).");
      }

      onDataExtracted(fullTextArray, file.name);
    } catch (error) {
      console.error(error);
      setErrorMsg("Gagal memproses PDF: " + (error?.message || String(error)));
    } finally {
      setProses("");
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setSeret(false);
    prosesFile(e.dataTransfer.files[0]);
  };

  return (
    <section className="rounded-lg bg-white p-5 shadow md:p-6">
      <h2 className="text-xl font-bold text-gray-800">Upload Laporan Presensi</h2>
      <p className="mb-4 mt-1 text-sm text-gray-600">
        PDF laporan presensi dari aplikasi absensi (berisi teks, bukan hasil scan).
      </p>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setSeret(true);
        }}
        onDragLeave={() => setSeret(false)}
        onDrop={onDrop}
        disabled={sibuk}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors ${
          seret
            ? "border-blue-500 bg-blue-50"
            : "border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50/50"
        } ${sibuk ? "cursor-wait" : "cursor-pointer"}`}
      >
        {sibuk ? (
          <>
            <svg className="h-8 w-8 animate-spin text-blue-600" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="font-semibold text-blue-700">{proses}</span>
          </>
        ) : (
          <>
            <svg className="h-10 w-10 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
            </svg>
            <span className="text-base font-semibold text-gray-800">
              Tarik file PDF ke sini, atau <span className="text-blue-600 underline">klik untuk memilih</span>
            </span>
            <span className="text-xs text-gray-500">Contoh: laporan_presensi_semua_WS_03-12-2026_sampai_16-12-2026.pdf</span>
          </>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        aria-label="Pilih file PDF presensi"
        className="hidden"
        onChange={(e) => {
          prosesFile(e.target.files[0]);
          e.target.value = ""; // agar file yang sama bisa dipilih ulang
        }}
      />

      {errorMsg && (
        <div role="alert" className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}
    </section>
  );
}
