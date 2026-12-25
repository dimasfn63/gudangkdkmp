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

export type BarisHitung = {
  qty: number;
  harga: number;
  diskonJenis: JenisDiskon;
  diskonNilai: number;
};

export type HasilBaris = { kotor: number; diskon: number; bersih: number; valid: boolean };

export function hitungBaris(b: BarisHitung): HasilBaris {
  const kotor = Math.round((Number.isFinite(b.qty) ? b.qty : 0) * b.harga);
  let diskon = 0;
  if (b.diskonJenis === "percent") diskon = Math.round((kotor * b.diskonNilai) / 100);
  if (b.diskonJenis === "amount") diskon = Math.round(b.diskonNilai);
  const valid =
    b.diskonNilai >= 0 && diskon <= kotor && !(b.diskonJenis === "percent" && b.diskonNilai > 100);
  const aman = Math.min(Math.max(diskon, 0), kotor);
  return { kotor, diskon: aman, bersih: kotor - aman, valid };
}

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
  baris: BarisHitung[],
  jenisDiskon: JenisDiskon,
  nilaiDiskon: number,
  tarifPajak: number
): HasilHitung {
  const hasil = baris.map(hitungBaris);
  const subtotal = hasil.reduce((a, b) => a + b.bersih, 0);
  let diskon = 0;
  if (jenisDiskon === "percent") diskon = Math.round((subtotal * nilaiDiskon) / 100);
  if (jenisDiskon === "amount") diskon = Math.round(nilaiDiskon);
  const diskonValid =
    hasil.every((h) => h.valid) &&
    nilaiDiskon >= 0 &&
    diskon <= subtotal &&
    !(jenisDiskon === "percent" && nilaiDiskon > 100);
  if (!diskonValid) diskon = Math.min(Math.max(diskon, 0), subtotal);
  const dasarPajak = subtotal - diskon;
  const pajak = Math.round((dasarPajak * tarifPajak) / 100);
  return { subtotal, diskon, dasarPajak, pajak, total: dasarPajak + pajak, diskonValid };
}

// Nomor WhatsApp Indonesia: 0812... atau 812... -> 62812...
export function nomorWa(mentah: string): string {
  const d = mentah.replace(/\D/g, "");
  if (d.startsWith("62")) return d;
  if (d.startsWith("0")) return `62${d.slice(1)}`;
  if (d.startsWith("8")) return `62${d}`;
  return d;
}
