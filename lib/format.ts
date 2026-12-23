const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 });
const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export const formatAngka = (n: number | string | null | undefined) =>
  angka.format(Number(n ?? 0));

export const formatRupiah = (n: number | string | null | undefined) =>
  rupiah.format(Number(n ?? 0));

// Tanggal hari ini (yyyy-mm-dd) menurut waktu Jakarta.
export const hariIniJakarta = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
