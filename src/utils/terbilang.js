const HURUF = [
  "",
  "Satu",
  "Dua",
  "Tiga",
  "Empat",
  "Lima",
  "Enam",
  "Tujuh",
  "Delapan",
  "Sembilan",
  "Sepuluh",
  "Sebelas",
];

const angkaTerbilang = (nilai) => {
  if (nilai < 12) return " " + HURUF[nilai];
  if (nilai < 20) return angkaTerbilang(nilai - 10) + " Belas";
  if (nilai < 100)
    return (
      angkaTerbilang(Math.floor(nilai / 10)) +
      " Puluh" +
      angkaTerbilang(nilai % 10)
    );
  if (nilai < 200) return " Seratus" + angkaTerbilang(nilai - 100);
  if (nilai < 1000)
    return (
      angkaTerbilang(Math.floor(nilai / 100)) +
      " Ratus" +
      angkaTerbilang(nilai % 100)
    );
  if (nilai < 2000) return " Seribu" + angkaTerbilang(nilai - 1000);
  if (nilai < 1e6)
    return (
      angkaTerbilang(Math.floor(nilai / 1000)) +
      " Ribu" +
      angkaTerbilang(nilai % 1000)
    );
  if (nilai < 1e9)
    return (
      angkaTerbilang(Math.floor(nilai / 1e6)) +
      " Juta" +
      angkaTerbilang(nilai % 1e6)
    );
  if (nilai < 1e12)
    return (
      angkaTerbilang(Math.floor(nilai / 1e9)) +
      " Milyar" +
      angkaTerbilang(nilai % 1e9)
    );
  return (
    angkaTerbilang(Math.floor(nilai / 1e12)) +
    " Triliun" +
    angkaTerbilang(nilai % 1e12)
  );
};

export const convertTerbilang = (nilai) => {
  const bulat = Math.round(Math.abs(Number(nilai) || 0));
  if (bulat === 0) return "Nol Rupiah";
  const teks = angkaTerbilang(bulat).replace(/\s+/g, " ").trim() + " Rupiah";
  return nilai < 0 ? "Minus " + teks : teks;
};
