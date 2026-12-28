import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { idSchema } from "@/lib/validations/gudang";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return new Response("Data tidak valid.", { status: 400 });

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return new Response("Silakan masuk dulu.", { status: 401 });
  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return new Response("Koperasi tidak ditemukan.", { status: 404 });

  const { data: r } = await supabase.from("shu_runs").select("fiscal_year, total_shu, status")
    .eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!r) return new Response("Data tidak ditemukan.", { status: 404 });

  const { data: bagi, error } = await supabase
    .from("shu_member_shares")
    .select("savings_basis, interest_basis, share_savings, share_usaha, share_total, members(name, member_number)")
    .eq("run_id", id)
    .order("share_total", { ascending: false })
    .limit(5000);
  if (error) {
    console.error("ekspor SHU gagal:", error);
    return new Response("Gagal membaca data.", { status: 500 });
  }

  const buku = new ExcelJS.Workbook();
  const lembar = buku.addWorksheet(`SHU ${r.fiscal_year}`);
  lembar.columns = [
    { header: "No", key: "no", width: 6 },
    { header: "No. Anggota", key: "nomor", width: 14 },
    { header: "Nama", key: "nama", width: 30 },
    { header: "Dasar Simpanan", key: "sb", width: 18 },
    { header: "Dasar Jasa Pinjaman", key: "ib", width: 20 },
    { header: "SHU Jasa Simpanan", key: "ss", width: 20 },
    { header: "SHU Jasa Usaha", key: "su", width: 18 },
    { header: "Total SHU", key: "st", width: 16 },
  ];
  lembar.getRow(1).font = { bold: true };
  lembar.views = [{ state: "frozen", ySplit: 1 }];

  (bagi ?? []).forEach((b, i) => {
    const m = Array.isArray(b.members) ? b.members[0] : b.members;
    lembar.addRow({
      no: i + 1,
      nomor: m?.member_number ?? "",
      nama: m?.name ?? "",
      sb: Number(b.savings_basis),
      ib: Number(b.interest_basis),
      ss: Number(b.share_savings),
      su: Number(b.share_usaha),
      st: Number(b.share_total),
    });
  });
  ["sb", "ib", "ss", "su", "st"].forEach((k) => (lembar.getColumn(k).numFmt = "#,##0"));

  const isi = await buku.xlsx.writeBuffer();
  return new Response(isi as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="shu-${r.fiscal_year}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
