const LANGKAH = ["Upload PDF", "Periksa & lengkapi", "Export & cetak"];

// aktif: nomor langkah yang sedang dikerjakan (1-3); selesai: daftar nomor yang sudah beres.
export default function LangkahKerja({ aktif, selesai = [], keterangan = {} }) {
  return (
    <ol className="mb-4 grid grid-cols-3 gap-2" aria-label="Langkah kerja">
      {LANGKAH.map((judul, i) => {
        const no = i + 1;
        const beres = selesai.includes(no);
        const sekarang = no === aktif;
        return (
          <li
            key={judul}
            aria-current={sekarang ? "step" : undefined}
            className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-center sm:flex-row sm:gap-2 sm:px-3 sm:text-left ${
              sekarang
                ? "border-blue-500 bg-blue-50"
                : beres
                  ? "border-emerald-300 bg-emerald-50"
                  : "border-gray-200 bg-white"
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                beres ? "bg-emerald-600 text-white" : sekarang ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-600"
              }`}
            >
              {beres ? "✓" : no}
            </span>
            <span className="min-w-0">
              <span className={`block text-xs font-semibold leading-tight sm:text-sm ${sekarang ? "text-blue-900" : "text-gray-700"}`}>
                {judul}
              </span>
              {keterangan[no] && (
                <span className="hidden truncate text-xs text-gray-500 sm:block">{keterangan[no]}</span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
