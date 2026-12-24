import ExcelJS from "exceljs";
import { barangSchema } from "@/lib/validations/stok";
import { JENIS_USAHA, umkmSchema } from "@/lib/validations/umkm";

export const MAKS_BARIS = 1000;
export const MAKS_UKURAN = 800 * 1024; // 800 KB

export type JenisImpor = "barang" | "umkm";

export type BarisHasil<T> = {
  no: number; // nomor baris di Excel
  ok: boolean;
  pesan?: string;
  data?: T;
};

export type DataBarang = {
  name: string; category?: string; unit: string; buy_price: number;
  sell_price: number; min_stock: number; status: "active" | "inactive"; stok_awal: number;
};
export type DataUmkm = {
  business_name: string; business_type: string; owner_name: string; phone?: string;
  address?: string; rt?: string; rw?: string; village?: string;
  status: "active" | "inactive"; notes?: string;
};

export const KOLOM_BARANG = [
  "Nama Barang", "Kategori", "Satuan", "Harga Beli", "Harga Jual", "Stok Minimum", "Stok Awal", "Status",
];
export const KOLOM_UMKM = [
  "Nama Usaha", "Jenis Usaha", "Pemilik", "Telepon", "Alamat", "RT", "RW", "Desa", "Status", "Catatan",
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Baca sheet pertama menjadi daftar baris { kolomTernormalisasi: teks }.
async function bacaExcel(
  buf: ArrayBuffer,
  kolomWajib: string[]
): Promise<{ error?: string; baris: { no: number; sel: Record<string, string> }[] }> {
  const buku = new ExcelJS.Workbook();
  try {
    await buku.xlsx.load(buf);
  } catch {
    return { error: "File tidak bisa dibaca. Gunakan file .xlsx (bukan .xls atau .csv).", baris: [] };
  }
  const lembar = buku.worksheets[0];
  if (!lembar) return { error: "File Excel kosong.", baris: [] };

  const kepala = new Map<number, string>();
  lembar.getRow(1).eachCell((c, i) => kepala.set(i, norm(c.text ?? "")));
  const ada = new Set(kepala.values());
  const hilang = kolomWajib.filter((k) => !ada.has(norm(k)));
  if (hilang.length) {
    return { error: `Kolom wajib tidak ditemukan: ${hilang.join(", ")}. Unduh template dan ikuti judul kolomnya.`, baris: [] };
  }

  const hasil: { no: number; sel: Record<string, string> }[] = [];
  lembar.eachRow({ includeEmpty: false }, (row, no) => {
    if (no === 1) return;
    const sel: Record<string, string> = {};
    kepala.forEach((nama, i) => {
      const t = (row.getCell(i).text ?? "").trim();
      if (nama) sel[nama] = t;
    });
    if (Object.values(sel).every((v) => v === "")) return; // baris kosong
    hasil.push({ no, sel });
  });

  if (hasil.length === 0) return { error: "Tidak ada baris data di file.", baris: [] };
  if (hasil.length > MAKS_BARIS) {
    return { error: `Terlalu banyak baris (${hasil.length}). Maksimal ${MAKS_BARIS} per impor.`, baris: [] };
  }
  return { baris: hasil };
}

// "1.500" / "1,500" / "1500" -> "1500"; desimal "2,5" -> "2.5"
function angka(s: string | undefined): string {
  if (!s) return "";
  let t = s.replace(/[Rp\s]/gi, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, "");
  else t = t.replace(",", ".");
  return t;
}

const statusDari = (s: string | undefined) => {
  const t = (s ?? "").toLowerCase();
  if (t === "" || t === "aktif" || t === "active") return "active";
  if (t === "nonaktif" || t === "tidak aktif" || t === "inactive") return "inactive";
  return "?";
};

export async function periksaBarang(buf: ArrayBuffer) {
  const baca = await bacaExcel(buf, ["Nama Barang", "Satuan"]);
  if (baca.error) return { error: baca.error, baris: [] as BarisHasil<DataBarang>[] };

  const lihat = new Set<string>();
  const baris = baca.baris.map(({ no, sel }): BarisHasil<DataBarang> => {
    const status = statusDari(sel[norm("Status")]);
    if (status === "?") return { no, ok: false, pesan: 'Status harus "Aktif" atau "Nonaktif".' };

    const stokAwalTeks = angka(sel[norm("Stok Awal")]);
    const stokAwal = stokAwalTeks === "" ? 0 : Number(stokAwalTeks);
    if (!Number.isFinite(stokAwal) || stokAwal < 0 || stokAwal > 1_000_000_000) {
      return { no, ok: false, pesan: "Stok awal harus angka 0 atau lebih." };
    }

    const p = barangSchema.safeParse({
      name: sel[norm("Nama Barang")],
      category: sel[norm("Kategori")],
      unit: sel[norm("Satuan")],
      buy_price: angka(sel[norm("Harga Beli")]),
      sell_price: angka(sel[norm("Harga Jual")]),
      min_stock: angka(sel[norm("Stok Minimum")]),
      status,
      notes: "",
    });
    if (!p.success) return { no, ok: false, pesan: p.error.issues[0]?.message ?? "Data tidak valid." };

    const kunci = p.data.name.toLowerCase();
    if (lihat.has(kunci)) return { no, ok: false, pesan: "Nama barang kembar di dalam file." };
    lihat.add(kunci);

    return {
      no, ok: true,
      data: {
        name: p.data.name, category: p.data.category, unit: p.data.unit,
        buy_price: p.data.buy_price, sell_price: p.data.sell_price,
        min_stock: p.data.min_stock, status: p.data.status, stok_awal: stokAwal,
      },
    };
  });
  return { baris };
}

export async function periksaUmkm(buf: ArrayBuffer) {
  const baca = await bacaExcel(buf, ["Nama Usaha", "Pemilik"]);
  if (baca.error) return { error: baca.error, baris: [] as BarisHasil<DataUmkm>[] };

  const lihat = new Set<string>();
  const baris = baca.baris.map(({ no, sel }): BarisHasil<DataUmkm> => {
    const status = statusDari(sel[norm("Status")]);
    if (status === "?") return { no, ok: false, pesan: 'Status harus "Aktif" atau "Nonaktif".' };

    // Jenis usaha boleh label ("Kuliner") atau nilai; kosong = lainnya.
    const jenisMentah = (sel[norm("Jenis Usaha")] ?? "").toLowerCase();
    const jenis = jenisMentah === "" ? "lainnya"
      : JENIS_USAHA.find((j) => j.value === jenisMentah || j.label.toLowerCase() === jenisMentah)?.value;
    if (!jenis) {
      return { no, ok: false, pesan: `Jenis usaha harus salah satu: ${JENIS_USAHA.map((j) => j.label).join(", ")}.` };
    }

    const p = umkmSchema.safeParse({
      business_name: sel[norm("Nama Usaha")],
      business_type: jenis,
      description: "",
      owner_name: sel[norm("Pemilik")],
      phone: sel[norm("Telepon")],
      address: sel[norm("Alamat")],
      rt: sel[norm("RT")],
      rw: sel[norm("RW")],
      village: sel[norm("Desa")],
      status,
      notes: sel[norm("Catatan")],
    });
    if (!p.success) return { no, ok: false, pesan: p.error.issues[0]?.message ?? "Data tidak valid." };

    const kunci = `${p.data.business_name.toLowerCase()}|${p.data.owner_name.toLowerCase()}`;
    if (lihat.has(kunci)) return { no, ok: false, pesan: "UMKM kembar (nama usaha + pemilik) di dalam file." };
    lihat.add(kunci);

    return {
      no, ok: true,
      data: {
        business_name: p.data.business_name, business_type: p.data.business_type,
        owner_name: p.data.owner_name, phone: p.data.phone, address: p.data.address,
        rt: p.data.rt, rw: p.data.rw, village: p.data.village,
        status: p.data.status, notes: p.data.notes,
      },
    };
  });
  return { baris };
}
