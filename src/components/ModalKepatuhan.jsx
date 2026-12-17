import Modal from "./Modal";
import { formatRupiah } from "../utils/gaji";
import {
  BATAS_HARI_HARIAN_LEPAS,
  BATAS_LEMBUR_HARIAN,
  BATAS_LEMBUR_MINGGUAN,
  BULAN_BERTURUT,
  LEMBUR_WAJIB_MAKAN,
  faktorBulan,
  jamNormal,
} from "../utils/kepatuhan";

const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const labelBulan = (b) => {
  const [y, m] = b.split("-");
  return `${NAMA_BULAN[Number(m) - 1]} ${y}`;
};
const pendek = (tgl) => tgl.substring(0, 5);

function Kartu({ judul, nilai, ket, buruk }) {
  return (
    <div className={`rounded-lg border p-3 ${buruk ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"}`}>
      <div className="text-xs font-medium text-gray-600">{judul}</div>
      <div className={`text-lg font-bold ${buruk ? "text-red-700" : "text-emerald-700"}`}>{nilai}</div>
      {ket && <div className="text-xs text-gray-600">{ket}</div>}
    </div>
  );
}

const Lencana = ({ children, warna = "red" }) => (
  <span
    className={`mr-1 mb-1 inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold ${
      warna === "red" ? "bg-red-100 text-red-800" : warna === "amber" ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-700"
    }`}
  >
    {children}
  </span>
);

/** Hasil cek peraturan ketenagakerjaan (hanya informasi). hasil = cekKepatuhan(...) */
export default function ModalKepatuhan({ hasil, umk, onClose }) {
  const { pekerja, ringkasan: r, hariKerja } = hasil;
  return (
    <Modal
      judul="Cek Peraturan Ketenagakerjaan"
      subjudul="Hanya informasi. Tidak mengubah perhitungan upah, Excel, slip gaji, maupun Riwayat."
      lebar="max-w-5xl"
      onTutup={onClose}
      kaki={
        <button onClick={onClose} className="rounded bg-slate-700 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800">
          Tutup
        </button>
      }
    >
      <div className="space-y-5 text-sm">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          <Kartu
            judul={`Lembur > ${BATAS_LEMBUR_HARIAN} jam/hari`}
            nilai={`${r.hariLebih} hari`}
            ket="di hari kerja"
            buruk={r.hariLebih > 0}
          />
          <Kartu
            judul={`Lembur > ${BATAS_LEMBUR_MINGGUAN} jam/minggu`}
            nilai={`${r.mingguLebih} minggu`}
            ket="jumlah minggu-pekerja"
            buruk={r.mingguLebih > 0}
          />
          <Kartu
            judul="Upah lembur di bawah ketentuan"
            nilai={`${r.kurangBayar} pekerja`}
            ket={r.kurangBayar > 0 ? `selisih total ${formatRupiah(r.totalSelisih)}` : "sesuai atau di atas ketentuan"}
            buruk={r.kurangBayar > 0}
          />
          <Kartu
            judul="Upah di bawah UMK"
            nilai={umk > 0 ? `${r.diBawahUMK} pekerja` : "Belum dicek"}
            ket={umk > 0 ? `UMK ${formatRupiah(umk)}` : "isi UMK di tab Pengaturan"}
            buruk={umk > 0 ? r.diBawahUMK > 0 : false}
          />
          <Kartu
            judul={`Harian lepas ≥ ${BATAS_HARI_HARIAN_LEPAS} hari/bulan`}
            nilai={`${r.harianLepasBerisiko} berisiko`}
            ket={`${r.harianLepasPerhatian} pekerja perlu diperhatikan`}
            buruk={r.harianLepasBerisiko + r.harianLepasPerhatian > 0}
          />
          <Kartu
            judul={`Lembur ≥ ${LEMBUR_WAJIB_MAKAN} jam (wajib makan)`}
            nilai={`${r.wajibMakan} kali`}
            ket="makanan & minuman, bukan uang"
            buruk={false}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border text-xs">
            <thead className="bg-gray-100 text-gray-600">
              <tr>
                <th className="px-2 py-1.5 text-left">Nama</th>
                <th className="px-2 py-1.5 text-right">Lembur</th>
                <th className="px-2 py-1.5 text-right" title="Tarif lembur per jam (aplikasi) / upah sejam menurut peraturan">
                  Tarif / Upah sejam
                </th>
                <th className="px-2 py-1.5 text-right" title="Upah lembur + kerja di hari Minggu/libur menurut rumus perusahaan">
                  Dibayar
                </th>
                <th className="px-2 py-1.5 text-right" title="Minimal menurut peraturan untuk bagian yang sama">
                  Minimal
                </th>
                <th className="px-2 py-1.5 text-right">Selisih</th>
                <th className="px-2 py-1.5 text-left">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {pekerja.map((p) => (
                <tr key={p.nama} className="align-top">
                  <td className="whitespace-nowrap px-2 py-1.5 font-medium">{p.nama}</td>
                  <td className="px-2 py-1.5 text-right">{p.jamLembur} jam</td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right">
                    {p.upahHarian > 0 ? `${formatRupiah(p.tarif)} / ${formatRupiah(p.upahSejam)}` : "-"}
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right">{p.upahHarian > 0 ? formatRupiah(p.dibayar) : "-"}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right">{p.upahHarian > 0 ? formatRupiah(p.minimal) : "-"}</td>
                  <td className={`whitespace-nowrap px-2 py-1.5 text-right font-bold ${p.selisih > 0 ? "text-red-700" : "text-emerald-700"}`}>
                    {p.upahHarian > 0 ? (p.selisih > 0 ? `−${formatRupiah(p.selisih)}` : "✓") : "-"}
                  </td>
                  <td className="min-w-[16rem] px-2 py-1.5">
                    {p.upahHarian === 0 && <Lencana warna="gray">Upah belum diisi di Master</Lencana>}
                    {p.hariLebih.length > 0 && (
                      <Lencana>
                        &gt;{BATAS_LEMBUR_HARIAN} jam: {p.hariLebih.map((h) => `${pendek(h.tanggal)} (${h.L})`).join(", ")}
                      </Lencana>
                    )}
                    {p.mingguLebih.map((m) => (
                      <Lencana key={m.senin}>
                        {m.jam} jam/minggu (mulai {pendek(m.senin)})
                      </Lencana>
                    ))}
                    {p.hariIstirahatKerja.length > 0 && (
                      <Lencana warna="amber">Kerja hari Minggu/libur: {p.hariIstirahatKerja.map(pendek).join(", ")}</Lencana>
                    )}
                    {p.diBawahUMK && <Lencana>Upah sebulan {formatRupiah(p.upahBulan)} &lt; UMK</Lencana>}
                    {p.harianLepas.status !== "aman" && (
                      <Lencana warna={p.harianLepas.status === "berisiko" ? "red" : "amber"}>
                        ≥{BATAS_HARI_HARIAN_LEPAS} hari:{" "}
                        {p.harianLepas.lewat.map((b) => `${labelBulan(b.bulan)} (${b.hari})`).join(", ")}
                        {p.harianLepas.status === "berisiko" && ` — ${p.harianLepas.berturutMaks} bulan berturut-turut`}
                      </Lencana>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-2 rounded-lg border bg-gray-50 p-3 text-xs text-gray-700">
          <p className="font-bold text-gray-800">Dasar pengecekan</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              Upah sejam = upah harian × {faktorBulan(hariKerja)} ÷ 173 (sistem {hariKerja} hari kerja/minggu, ubah di
              Pengaturan).
            </li>
            <li>
              Lembur hari kerja: jam pertama 1,5×, jam berikutnya 2× upah sejam. Maks. {BATAS_LEMBUR_HARIAN} jam/hari dan{" "}
              {BATAS_LEMBUR_MINGGUAN} jam/minggu.
            </li>
            <li>
              Kerja di hari Minggu/libur: seluruh jam dihitung lembur, jam 1–{jamNormal(hariKerja)} 2×, jam ke-
              {jamNormal(hariKerja) + 1} 3×, selanjutnya 4×. Jam kerja diperkirakan {jamNormal(hariKerja)} jam + jam lembur
              dari tabel.
            </li>
            <li>
              &quot;Dibayar&quot; = tarif lembur × jam lembur, ditambah upah harian + lembur untuk hari Minggu/libur, sesuai
              rumus perusahaan yang dipakai di Excel.
            </li>
            <li>
              Harian lepas: bekerja ≥ {BATAS_HARI_HARIAN_LEPAS} hari/bulan selama {BULAN_BERTURUT} bulan berturut-turut
              membuat perjanjian kerja harian berubah menjadi PKWTT (pekerja tetap). Dihitung dari Riwayat + rekap ini;
              bulan yang datanya belum lengkap bisa terhitung lebih sedikit.
            </li>
            <li>
              Lembur ≥ {LEMBUR_WAJIB_MAKAN} jam: perusahaan wajib menyediakan makanan &amp; minuman (min. 1.400 kkal) yang
              tidak dapat diganti uang. Uang makan tetap boleh diberikan sebagai tambahan.
            </li>
          </ul>
          <p className="text-gray-500">
            Acuan: PP 35/2021, PP 36/2021 jo. PP 51/2023, dan UU 27/2026 tentang Pelindungan Ketenagakerjaan. Ini alat bantu,
            bukan nasihat hukum; konfirmasikan ke HR, konsultan, atau Disnaker setempat.
          </p>
        </div>
      </div>
    </Modal>
  );
}
