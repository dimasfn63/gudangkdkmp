import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";

export async function GET() {
  const supabase = await createClient();

  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return new Response("Silakan masuk dulu.", { status: 401 });

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return new Response("Koperasi tidak ditemukan.", { status: 404 });

  const { data: baris, error } = await supabase
    .from("items_stock")
    .select("name, category, unit, buy_price, sell_price, min_stock, stock, status")
    .eq("cooperative_id", koperasi.id)
    .order("name")
    .limit(5000);

  if (error) {
    console.error("ekspor stok gagal:", error);
    return new Response("Gagal membaca data.", { status: 500 });
  }

  const buku = new ExcelJS.Workbook();
  const lembar = buku.addWorksheet("Stok Barang");
  lembar.columns = [
    { header: "No", key: "no", width: 6 },
    { header: "Nama Barang", key: "name", width: 32 },
    { header: "Kategori", key: "category", width: 18 },
    { header: "Satuan", key: "unit", width: 10 },
    { header: "Stok", key: "stock", width: 12 },
    { header: "Stok Minimum", key: "min_stock", width: 14 },
    { header: "Keterangan Stok", key: "keterangan", width: 16 },
    { header: "Harga Beli", key: "buy_price", width: 16 },
    { header: "Harga Jual", key: "sell_price", width: 16 },
    { header: "Nilai Stok (Harga Beli)", key: "nilai", width: 22 },
    { header: "Status", key: "status", width: 12 },
  ];
  lembar.getRow(1).font = { bold: true };
  lembar.views = [{ state: "frozen", ySplit: 1 }];

  (baris ?? []).forEach((b, i) => {
    const stok = Number(b.stock);
    const min = Number(b.min_stock);
    const keterangan =
      stok <= 0 ? "Habis" : min > 0 && stok <= min ? "Menipis" : "Cukup";
    lembar.addRow({
      no: i + 1,
      name: b.name,
      category: b.category ?? "",
      unit: b.unit,
      stock: stok,
      min_stock: min,
      keterangan,
      buy_price: Number(b.buy_price),
      sell_price: Number(b.sell_price),
      nilai: stok * Number(b.buy_price),
      status: b.status === "active" ? "Aktif" : "Nonaktif",
    });
  });
  lembar.getColumn("buy_price").numFmt = "#,##0";
  lembar.getColumn("sell_price").numFmt = "#,##0";
  lembar.getColumn("nilai").numFmt = "#,##0";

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
      "Content-Disposition": `attachment; filename="stok-${slug}-${tanggal}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
