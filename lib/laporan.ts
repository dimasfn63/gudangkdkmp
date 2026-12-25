import type { SupabaseClient } from "@supabase/supabase-js";

export type Ringkasan = {
  trx_count: number; subtotal: number; discount: number; tax: number;
  total: number; cost: number; gross_profit: number; voided_count: number;
  return_count: number; return_amount: number;
};
export type Harian = { day: string; trx_count: number; total: number; gross_profit: number };
export type Terlaris = { item_name: string; unit: string; quantity: number; revenue: number; profit: number };
export type PerMetode = { payment_method: string; trx_count: number; total: number };

export type DataLaporan = {
  error?: string;
  ringkasan: Ringkasan;
  harian: Harian[];
  terlaris: Terlaris[];
  perMetode: PerMetode[];
};

const num = (v: unknown) => Number(v ?? 0);

const kosong: Ringkasan = {
  trx_count: 0, subtotal: 0, discount: 0, tax: 0, total: 0, cost: 0, gross_profit: 0, voided_count: 0,
  return_count: 0, return_amount: 0,
};

export async function ambilLaporan(
  supabase: SupabaseClient,
  koperasiId: string,
  dari: string,
  sampai: string,
  batasTerlaris = 10
): Promise<DataLaporan> {
  const arg = { p_cooperative_id: koperasiId, p_from: dari, p_to: sampai };
  const [r, h, t, m] = await Promise.all([
    supabase.rpc("report_summary", arg),
    supabase.rpc("report_daily", arg),
    supabase.rpc("report_top_items", { ...arg, p_limit: batasTerlaris }),
    supabase.rpc("report_by_method", arg),
  ]);

  const galat = r.error ?? h.error ?? t.error ?? m.error;
  if (galat) {
    console.error("laporan gagal:", galat);
    const pesan = galat.message?.includes("RENTANG_TIDAK_VALID")
      ? "Rentang tanggal tidak valid (maksimal 400 hari)."
      : `Gagal membaca laporan. [kode: ${galat.code ?? "?"}] Pastikan SQL tahap 7 dan 8 sudah dijalankan.`;
    return { error: pesan, ringkasan: kosong, harian: [], terlaris: [], perMetode: [] };
  }

  const baris = (r.data as Record<string, unknown>[] | null)?.[0];
  return {
    ringkasan: baris
      ? {
          trx_count: num(baris.trx_count), subtotal: num(baris.subtotal),
          discount: num(baris.discount), tax: num(baris.tax), total: num(baris.total),
          cost: num(baris.cost), gross_profit: num(baris.gross_profit),
          voided_count: num(baris.voided_count),
          return_count: num(baris.return_count), return_amount: num(baris.return_amount),
        }
      : kosong,
    harian: ((h.data ?? []) as Record<string, unknown>[]).map((x) => ({
      day: String(x.day), trx_count: num(x.trx_count), total: num(x.total), gross_profit: num(x.gross_profit),
    })),
    terlaris: ((t.data ?? []) as Record<string, unknown>[]).map((x) => ({
      item_name: String(x.item_name), unit: String(x.unit), quantity: num(x.quantity),
      revenue: num(x.revenue), profit: num(x.profit),
    })),
    perMetode: ((m.data ?? []) as Record<string, unknown>[]).map((x) => ({
      payment_method: String(x.payment_method), trx_count: num(x.trx_count), total: num(x.total),
    })),
  };
}
