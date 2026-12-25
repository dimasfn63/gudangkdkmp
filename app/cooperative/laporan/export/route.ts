import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { hariIniJakarta } from "@/lib/format";
import { NAMA_METODE } from "@/lib/kasir";
import { ambilLaporan } from "@/lib/laporan";
import { awalBulan, tanggalValid } from "@/lib/tanggal";

export async function GET(request: Request) {
  const supabase = await createClient();

  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return new Response("Silakan masuk dulu.", { status: 401 });

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return new Response("Koperasi tidak ditemukan.", { status: 404 });

  const peran = await ambilPeranSaya(supabase, koperasi.id, sesi.claims.sub);
  if (!adalahManajer(peran)) return new Response("Tidak berhak.", { status: 403 });

  const url = new URL(request.url);
  const hariIni = hariIniJakarta();
  const q1 = url.searchParams.get("dari");
  const q2 = url.searchParams.get("sampai");
  const dari = tanggalValid(q1) ? q1 : awalBulan(hariIni);
  const sampai = tanggalValid(q2) ? q2 : hariIni;

  const lap = await ambilLaporan(supabase, koperasi.id, dari, sampai, 100);
  if (lap.error) return new Response(lap.error, { status: 400 });

  const buku = new ExcelJS.Workbook();
  const r = lap.ringkasan;

  const l1 = buku.addWorksheet("Ringkasan");
  l1.columns = [{ width: 32 }, { width: 22 }];
  const baris: [string, string | number][] = [
    ["Koperasi", koperasi.name],
    ["Periode", `${dari} s/d ${sampai}`],
    ["Jumlah transaksi", r.trx_count],
    ["Subtotal", r.subtotal],
    ["Diskon", r.discount],
    ["PPN dipungut", r.tax],
    ["Total penjualan (sebelum retur)", r.total],
    ["Jumlah retur", r.return_count],
    ["Uang retur", r.return_amount],
    ["Penjualan bersih", r.total - r.return_amount],
    ["Harga beli barang terjual", r.cost],
    ["Laba kotor", r.gross_profit],
    ["Transaksi dibatalkan", r.voided_count],
  ];
  baris.forEach(([k, v]) => {
    const row = l1.addRow([k, v]);
    row.getCell(1).font = { bold: true };
    if (typeof v === "number" && k !== "Jumlah transaksi" && k !== "Transaksi dibatalkan" && k !== "Jumlah retur") {
      row.getCell(2).numFmt = "#,##0";
    }
  });

  const l2 = buku.addWorksheet("Per Hari");
  l2.columns = [
    { header: "Tanggal", key: "day", width: 14 },
    { header: "Transaksi", key: "n", width: 12 },
    { header: "Total", key: "total", width: 16 },
    { header: "Laba Kotor", key: "laba", width: 16 },
  ];
  l2.getRow(1).font = { bold: true };
  lap.harian.forEach((h) => l2.addRow({ day: h.day, n: h.trx_count, total: h.total, laba: h.gross_profit }));
  l2.getColumn("total").numFmt = "#,##0";
  l2.getColumn("laba").numFmt = "#,##0";

  const l3 = buku.addWorksheet("Barang Terlaris");
  l3.columns = [
    { header: "Barang", key: "b", width: 32 },
    { header: "Satuan", key: "u", width: 10 },
    { header: "Jumlah", key: "q", width: 12 },
    { header: "Pendapatan", key: "rev", width: 16 },
    { header: "Laba Kotor", key: "p", width: 16 },
  ];
  l3.getRow(1).font = { bold: true };
  lap.terlaris.forEach((t) =>
    l3.addRow({ b: t.item_name, u: t.unit, q: t.quantity, rev: t.revenue, p: t.profit })
  );
  l3.getColumn("rev").numFmt = "#,##0";
  l3.getColumn("p").numFmt = "#,##0";

  const l4 = buku.addWorksheet("Per Metode");
  l4.columns = [
    { header: "Metode", key: "m", width: 16 },
    { header: "Transaksi", key: "n", width: 12 },
    { header: "Total", key: "t", width: 16 },
  ];
  l4.getRow(1).font = { bold: true };
  lap.perMetode.forEach((m) =>
    l4.addRow({ m: NAMA_METODE[m.payment_method] ?? m.payment_method, n: m.trx_count, t: m.total })
  );
  l4.getColumn("t").numFmt = "#,##0";

  const isi = await buku.xlsx.writeBuffer();
  const slug =
    koperasi.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "koperasi";

  return new Response(new Uint8Array(isi as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="laporan-${slug}-${dari}_${sampai}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
