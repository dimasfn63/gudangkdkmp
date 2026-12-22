import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { JENIS_USAHA } from "@/lib/validations/umkm";

const LABEL_JENIS: Record<string, string> = Object.fromEntries(
  JENIS_USAHA.map((j) => [j.value, j.label])
);

export async function GET() {
  const supabase = await createClient();

  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return new Response("Silakan masuk dulu.", { status: 401 });

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return new Response("Koperasi tidak ditemukan.", { status: 404 });

  const { data: baris, error } = await supabase
    .from("umkm")
    .select(
      "business_name, business_type, description, owner_name, phone, address, rt, rw, village, status, notes, created_at"
    )
    .eq("cooperative_id", koperasi.id)
    .order("business_name")
    .limit(5000);

  if (error) {
    console.error("ekspor umkm gagal:", error);
    return new Response("Gagal membaca data.", { status: 500 });
  }

  const buku = new ExcelJS.Workbook();
  const lembar = buku.addWorksheet("Data UMKM");
  lembar.columns = [
    { header: "No", key: "no", width: 6 },
    { header: "Nama Usaha", key: "business_name", width: 30 },
    { header: "Jenis Usaha", key: "jenis", width: 16 },
    { header: "Deskripsi", key: "description", width: 36 },
    { header: "Nama Pemilik", key: "owner_name", width: 26 },
    { header: "Telepon", key: "phone", width: 18 },
    { header: "Alamat", key: "address", width: 32 },
    { header: "RT", key: "rt", width: 6 },
    { header: "RW", key: "rw", width: 6 },
    { header: "Desa/Kelurahan", key: "village", width: 22 },
    { header: "Status", key: "status", width: 12 },
    { header: "Catatan", key: "notes", width: 32 },
    { header: "Dicatat Pada", key: "created_at", width: 14 },
  ];
  lembar.getRow(1).font = { bold: true };
  lembar.views = [{ state: "frozen", ySplit: 1 }];

  (baris ?? []).forEach((b, i) => {
    lembar.addRow({
      no: i + 1,
      business_name: b.business_name,
      jenis: LABEL_JENIS[b.business_type] ?? b.business_type,
      description: b.description ?? "",
      owner_name: b.owner_name,
      // Telepon disimpan sebagai teks agar angka 0 di depan tidak hilang.
      phone: b.phone ?? "",
      address: b.address ?? "",
      rt: b.rt ?? "",
      rw: b.rw ?? "",
      village: b.village ?? "",
      status: b.status === "active" ? "Aktif" : "Nonaktif",
      notes: b.notes ?? "",
      created_at: String(b.created_at).slice(0, 10),
    });
  });
  lembar.getColumn("phone").numFmt = "@";

  const isi = await buku.xlsx.writeBuffer();
  const slug =
    koperasi.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "koperasi";
  const tanggal = new Date().toISOString().slice(0, 10);

  return new Response(new Uint8Array(isi as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="umkm-${slug}-${tanggal}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
