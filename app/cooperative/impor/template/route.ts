import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { KOLOM_BARANG, KOLOM_UMKM } from "@/lib/impor";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return new Response("Silakan masuk dulu.", { status: 401 });

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return new Response("Koperasi tidak ditemukan.", { status: 404 });
  const peran = await ambilPeranSaya(supabase, koperasi.id, sesi.claims.sub);
  if (!adalahManajer(peran)) return new Response("Tidak berhak.", { status: 403 });

  const jenis = new URL(request.url).searchParams.get("jenis") === "umkm" ? "umkm" : "barang";
  const buku = new ExcelJS.Workbook();
  const l = buku.addWorksheet(jenis === "barang" ? "Barang" : "UMKM");

  if (jenis === "barang") {
    l.columns = KOLOM_BARANG.map((h) => ({ header: h, width: Math.max(14, h.length + 4) }));
    l.addRow(["Beras Premium 5 kg", "Sembako", "karung", 60000, 68000, 5, 20, "Aktif"]);
    l.addRow(["Minyak Goreng 1 L", "Sembako", "botol", 15000, 18000, 10, 0, "Aktif"]);
  } else {
    l.columns = KOLOM_UMKM.map((h) => ({ header: h, width: Math.max(14, h.length + 4) }));
    l.addRow(["Warung Bu Sari", "Kuliner", "Sari Wulandari", "081234567890", "Jl. Mawar 1", "01", "02", "Suci", "Aktif", ""]);
    l.addRow(["Keripik Pak Budi", "Perdagangan", "Budi Santoso", "", "", "", "", "Suci", "Aktif", "Contoh baris, hapus"]);
  }
  l.getRow(1).font = { bold: true };
  // RT/RW sebagai teks agar angka 0 di depan tidak hilang.
  if (jenis === "umkm") {
    l.getColumn(6).numFmt = "@";
    l.getColumn(7).numFmt = "@";
    l.getColumn(4).numFmt = "@";
  }

  const p = buku.addWorksheet("Petunjuk");
  p.columns = [{ width: 100 }];
  const teks =
    jenis === "barang"
      ? [
          "Isi di sheet 'Barang'. Hapus dua baris contoh sebelum mengunggah.",
          "Wajib: Nama Barang, Satuan. Lainnya boleh kosong (harga kosong = 0).",
          "Status: Aktif atau Nonaktif (kosong = Aktif).",
          "Stok Awal: jumlah barang saat ini; otomatis dicatat sebagai barang masuk.",
          "Barang yang namanya sudah ada di aplikasi akan dilewati (tidak diubah).",
          "Maksimal 1000 baris per file.",
        ]
      : [
          "Isi di sheet 'UMKM'. Hapus dua baris contoh sebelum mengunggah.",
          "Wajib: Nama Usaha, Pemilik.",
          "Jenis Usaha: Kuliner, Pertanian, Kerajinan, Perdagangan, Jasa, atau Lainnya (kosong = Lainnya).",
          "Telepon 8-20 karakter. RT/RW angka maksimal 3 digit. Status: Aktif atau Nonaktif.",
          "UMKM dengan nama usaha dan pemilik yang sama akan dilewati.",
          "Maksimal 1000 baris per file.",
        ];
  teks.forEach((t) => p.addRow([t]));

  const isi = await buku.xlsx.writeBuffer();
  return new Response(new Uint8Array(isi as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="template-${jenis}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
