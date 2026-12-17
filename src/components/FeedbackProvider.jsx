import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FeedbackContext } from "../utils/feedback";

const WARNA_TOAST = {
  sukses: "bg-emerald-600",
  info: "bg-slate-800",
  galat: "bg-red-600",
};

// Pesan boleh berisi beberapa baris; baris diawali "- " ditampilkan sebagai daftar.
function IsiPesan({ pesan }) {
  const baris = String(pesan || "").split("\n");
  const blok = [];
  baris.forEach((b) => {
    const terakhir = blok[blok.length - 1];
    if (b.startsWith("- ")) {
      if (terakhir?.jenis === "daftar") terakhir.isi.push(b.slice(2));
      else blok.push({ jenis: "daftar", isi: [b.slice(2)] });
    } else if (b.trim() === "") {
      blok.push({ jenis: "jarak" });
    } else if (terakhir?.jenis === "teks") {
      terakhir.isi.push(b);
    } else {
      blok.push({ jenis: "teks", isi: [b] });
    }
  });
  return (
    <div className="space-y-1 text-sm text-gray-700">
      {blok.map((b, i) =>
        b.jenis === "daftar" ? (
          <ul key={i} className="list-disc pl-5 space-y-0.5">
            {b.isi.map((x, j) => (
              <li key={j}>{x}</li>
            ))}
          </ul>
        ) : b.jenis === "jarak" ? (
          <div key={i} className="h-1" />
        ) : (
          <p key={i}>{b.isi.join(" ")}</p>
        ),
      )}
    </div>
  );
}

function Dialog({ dialog, onTutup }) {
  const okRef = useRef(null);
  useEffect(() => {
    okRef.current?.focus();
    const esc = (e) => e.key === "Escape" && onTutup(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onTutup]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
      onClick={() => onTutup(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-judul"
        className="w-full max-w-md rounded-lg bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5">
          <h3 id="dialog-judul" className="mb-2 text-lg font-bold text-gray-900">
            {dialog.judul}
          </h3>
          <div className="max-h-[60vh] overflow-y-auto">
            <IsiPesan pesan={dialog.pesan} />
          </div>
        </div>
        <div className="flex justify-end gap-2 rounded-b-lg border-t bg-gray-50 px-5 py-3">
          {dialog.batal !== null && (
            <button
              onClick={() => onTutup(false)}
              className="rounded border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              {dialog.batal || "Batal"}
            </button>
          )}
          <button
            ref={okRef}
            onClick={() => onTutup(true)}
            className={`rounded px-4 py-2 text-sm font-bold text-white ${
              dialog.bahaya ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {dialog.ok || "OK"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const idRef = useRef(0);

  const toast = useCallback((pesan, jenis = "sukses") => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, pesan, jenis }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), jenis === "galat" ? 7000 : 4000);
  }, []);

  const konfirmasi = useCallback(
    (opsi) => new Promise((resolve) => setDialog({ judul: "Konfirmasi", ...opsi, resolve })),
    [],
  );
  const info = useCallback(
    (opsi) =>
      new Promise((resolve) =>
        setDialog({ judul: "Informasi", ...opsi, batal: null, resolve: () => resolve() }),
      ),
    [],
  );

  const tutupDialog = useCallback(
    (hasil) => {
      dialog?.resolve(hasil);
      setDialog(null);
    },
    [dialog],
  );

  const nilai = useMemo(() => ({ toast, konfirmasi, info }), [toast, konfirmasi, info]);

  return (
    <FeedbackContext.Provider value={nilai}>
      {children}
      {dialog && <Dialog dialog={dialog} onTutup={tutupDialog} />}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${WARNA_TOAST[t.jenis] || WARNA_TOAST.info}`}
          >
            {t.pesan}
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}
