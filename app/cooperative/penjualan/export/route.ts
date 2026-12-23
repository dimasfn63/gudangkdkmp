import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { hariIniJakarta } from "@/lib/format";
import { NAMA_METODE } from "@/lib/kasir";

const TGL = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const supabase = await createClient();

  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return new Response("Silakan masuk dulu.", { status: 401 });

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return new Response("Koperasi tidak ditemukan.", { status: 404 });

  const url = new URL(request.url);
  const hariIni = hariIniJakarta();
  const dariQ = url.searchParams.get("dari") ?? "";
  const sampaiQ = url.searchParams.get("sampai") ?? "";
  const dari = TGL.test(dariQ) ? dariQ : hariIni;
  const sampai = TGL.test(sampaiQ) ? sampaiQ : hariIni;

  const { data: penjualan, error } = await supabase
    .from("sales")
    .select(
      "id, sale_number, sold_at, customer_name, subtotal, discount_amount, tax_amount, total, payment_method, paid_amount, change_amount, status, void_reason, note"
    )
    .eq("cooperative_id", koperasi.id)
    .gte("sold_at", `${dari}T00:00:00+07:00`)
    .lte("sold_at", `${sampai}T23:59:59.999+07:00`)
    .order("sold_at", { ascending: true })
    .limit(5000);

  if (error) {
    console.error("ekspor penjualan gagal:", error);
    return new Response("Gagal membaca data.", { status: 500 });
  }

  const daftar = penjualan ?? [];
  const nomorPerId = new Map(daftar.map((s) => [s.id as string, s]));

  const { data: rincian, error: err2 } = daftar.length
    ? await supabase
        .from("sale_items")
        .select("sale_id, item_name, unit, quantity, unit_price, buy_price, line_total")
        .in("sale_id", daftar.map((s) => s.id))
        .limit(20000)
    : { data: [], error: null };

  if (err2) {
    console.error("ekspor rincian gagal:", err2);
    return new Response("Gagal membaca data.", { status: 500 });
  }

  const wib = (iso: string) =>
    new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });

  const buku = new ExcelJS.Workbook();

  const l1 = buku.addWorksheet("Penjualan");
  l1.columns = [
    { header: "No Transaksi", key: "no", width: 18 },
    { header: "Waktu (WIB)", key: "waktu", width: 20 },
    { header: "Pelanggan", key: "pel", width: 26 },
    { header: "Subtotal", key: "sub", width: 14 },
    { header: "Diskon", key: "disk", width: 14 },
    { header: "PPN", key: "ppn", width: 14 },
    { header: "Total", key: "total", width: 14 },
    { header: "Metode", key: "metode", width: 12 },
    { header: "Dibayar", key: "bayar", width: 14 },
    { header: "Kembali", key: "kembali", width: 14 },
    { header: "Status", key: "status", width: 14 },
    { header: "Alasan Batal", key: "alasan", width: 24 },
    { header: "Catatan", key: "cat", width: 24 },
  ];
  l1.getRow(1).font = { bold: true };
  l1.views = [{ state: "frozen", ySplit: 1 }];
  let totalSelesai = 0;
  for (const s of daftar) {
    if (s.status === "completed") totalSelesai += Number(s.total);
    l1.addRow({
      no: s.sale_number,
      waktu: wib(s.sold_at),
      pel: s.customer_name ?? "",
      sub: Number(s.subtotal),
      disk: Number(s.discount_amount),
      ppn: Number(s.tax_amount),
      total: Number(s.total),
      metode: NAMA_METODE[s.payment_method] ?? s.payment_method,
      bayar: Number(s.paid_amount),
      kembali: Number(s.change_amount),
      status: s.status === "completed" ? "Selesai" : "Dibatalkan",
      alasan: s.void_reason ?? "",
      cat: s.note ?? "",
    });
  }
  const jumlah = l1.addRow({ no: "TOTAL (tanpa yang dibatalkan)", total: totalSelesai });
  jumlah.font = { bold: true };
  for (const k of ["sub", "disk", "ppn", "total", "bayar", "kembali"]) {
    l1.getColumn(k).numFmt = "#,##0";
  }

  const l2 = buku.addWorksheet("Rincian Barang");
  l2.columns = [
    { header: "No Transaksi", key: "no", width: 18 },
    { header: "Status", key: "status", width: 14 },
    { header: "Barang", key: "barang", width: 30 },
    { header: "Satuan", key: "unit", width: 10 },
    { header: "Jumlah", key: "qty", width: 10 },
    { header: "Harga Jual", key: "harga", width: 14 },
    { header: "Harga Beli", key: "beli", width: 14 },
    { header: "Subtotal", key: "line", width: 14 },
  ];
  l2.getRow(1).font = { bold: true };
  l2.views = [{ state: "frozen", ySplit: 1 }];
  for (const r of rincian ?? []) {
    const s = nomorPerId.get(r.sale_id as string);
    l2.addRow({
      no: s?.sale_number ?? "",
      status: s?.status === "voided" ? "Dibatalkan" : "Selesai",
      barang: r.item_name,
      unit: r.unit,
      qty: Number(r.quantity),
      harga: Number(r.unit_price),
      beli: Number(r.buy_price),
      line: Number(r.line_total),
    });
  }
  for (const k of ["harga", "beli", "line"]) l2.getColumn(k).numFmt = "#,##0";

  const isi = await buku.xlsx.writeBuffer();
  const slug =
    koperasi.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) ||
    "koperasi";

  return new Response(new Uint8Array(isi as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="penjualan-${slug}-${dari}_${sampai}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
