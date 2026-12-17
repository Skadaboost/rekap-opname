// Konteks notifikasi (toast) & dialog konfirmasi, pengganti alert/confirm bawaan browser.
import { createContext, useContext } from "react";

export const FeedbackContext = createContext(null);

// -> { toast(pesan, jenis?), konfirmasi({ judul, pesan, ok, batal, bahaya }) => Promise<boolean>,
//      info({ judul, pesan }) => Promise<void> }
export const useFeedback = () => {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error("useFeedback harus dipakai di dalam <FeedbackProvider>");
  return ctx;
};
