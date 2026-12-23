// Tarif PPN (persen). Ubah angka ini jika tarif berubah.
// Harga jual barang dianggap BELUM termasuk PPN.
export const TARIF_PPN = 11;

export type JenisDiskon = "none" | "percent" | "amount";
export type MetodeBayar = "cash" | "transfer" | "qris";

export const NAMA_METODE: Record<string, string> = {
  cash: "Tunai",
  transfer: "Transfer",
  qris: "QRIS",
};

export type HasilHitung = {
  subtotal: number;
  diskon: number;
  dasarPajak: number;
  pajak: number;
  total: number;
  diskonValid: boolean;
};

// Rumus sama persis dengan fungsi create_sale di database.
// Database tetap menjadi penentu akhir; ini hanya untuk tampilan.
export function hitungTotal(
  barisJumlahHarga: { qty: number; harga: number }[],
  jenisDiskon: JenisDiskon,
  nilaiDiskon: number,
  tarifPajak: number
): HasilHitung {
  const subtotal = barisJumlahHarga.reduce(
    (a, b) => a + Math.round(b.qty * b.harga),
    0
  );
  let diskon = 0;
  if (jenisDiskon === "percent") diskon = Math.round((subtotal * nilaiDiskon) / 100);
  if (jenisDiskon === "amount") diskon = Math.round(nilaiDiskon);
  const diskonValid =
    nilaiDiskon >= 0 && diskon <= subtotal && !(jenisDiskon === "percent" && nilaiDiskon > 100);
  if (!diskonValid) diskon = Math.min(Math.max(diskon, 0), subtotal);
  const dasarPajak = subtotal - diskon;
  const pajak = Math.round((dasarPajak * tarifPajak) / 100);
  return { subtotal, diskon, dasarPajak, pajak, total: dasarPajak + pajak, diskonValid };
}
