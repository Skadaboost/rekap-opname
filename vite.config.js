import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: "/rekap-opname/", // nama repositori GitHub (untuk GitHub Pages)
  build: {
    // exceljs (~900 kB) dan pdf.js hanya dimuat saat dibutuhkan (lazy),
    // jadi ukuran chunk besar tersebut tidak memperlambat halaman awal.
    chunkSizeWarningLimit: 1000,
  },
});
