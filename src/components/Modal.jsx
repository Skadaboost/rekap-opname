import { useEffect } from "react";

// Kerangka jendela (modal) sederhana: judul, isi yang bisa digulir, dan kaki tombol.
export default function Modal({ judul, subjudul, onTutup, children, kaki, lebar = "max-w-2xl" }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onTutup();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onTutup]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 sm:p-4"
      onClick={onTutup}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={judul}
        className={`flex max-h-[92vh] w-full ${lebar} flex-col rounded-t-xl sm:rounded-lg bg-white shadow-xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900">{judul}</h3>
            {subjudul && <p className="mt-0.5 text-sm text-gray-500">{subjudul}</p>}
          </div>
          <button
            onClick={onTutup}
            aria-label="Tutup"
            className="-mr-1 rounded p-1 text-2xl leading-none text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {kaki && (
          <div className="flex flex-wrap justify-end gap-2 rounded-b-lg border-t bg-gray-50 px-5 py-3">
            {kaki}
          </div>
        )}
      </div>
    </div>
  );
}
