// Hitung tanggal (yyyy-mm-dd) tanpa membaca jam sekarang, aman untuk prerender.
const TGL = /^\d{4}-\d{2}-\d{2}$/;

export const tanggalValid = (s: string | undefined | null): s is string =>
  !!s && TGL.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

const keStr = (d: Date) => d.toISOString().slice(0, 10);
const dariStr = (s: string) => new Date(`${s}T00:00:00Z`);

export function tambahHari(s: string, n: number): string {
  const d = dariStr(s);
  d.setUTCDate(d.getUTCDate() + n);
  return keStr(d);
}

export function awalBulan(s: string): string {
  return `${s.slice(0, 7)}-01`;
}

export function akhirBulan(s: string): string {
  const d = dariStr(awalBulan(s));
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return keStr(d);
}

export function selisihHari(dari: string, sampai: string): number {
  return Math.round((dariStr(sampai).getTime() - dariStr(dari).getTime()) / 86400000);
}
