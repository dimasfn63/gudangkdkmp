import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { formatAngka } from "@/lib/format";
import { idSchema } from "@/lib/validations/gudang";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const { data: c } = await supabase
    .from("stock_counts").select("*").eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!c) notFound();

  const { data: item } = await supabase
    .from("stock_count_items")
    .select("id, item_name, unit, system_qty, counted_qty, difference")
    .eq("count_id", id)
    .order("item_name");

  const baris = item ?? [];
  const beda = baris.filter((i) => Number(i.difference) !== 0).length;

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/opname" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar opname</Link>
      <div className="rounded-lg border bg-white p-4 text-sm">
        <p className="text-lg font-bold">{c.count_number}</p>
        <p className="text-slate-600">{c.counted_at} · {baris.length} barang dihitung, {beda} berselisih</p>
        {c.note && <p className="text-slate-600">Catatan: {c.note}</p>}
      </div>
      <div className="space-y-2">
        {baris.map((i) => {
          const d = Number(i.difference);
          return (
            <div key={i.id} className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm">
              <div>
                <p className="font-medium">{i.item_name}</p>
                <p className="text-xs text-slate-500">
                  Sistem {formatAngka(i.system_qty)} → hitung {formatAngka(i.counted_qty)} {i.unit}
                </p>
              </div>
              <p className={`font-semibold ${d === 0 ? "text-slate-400" : d > 0 ? "text-green-700" : "text-[#C8102E]"}`}>
                {d > 0 ? "+" : ""}{formatAngka(d)}
              </p>
            </div>
          );
        })}
      </div>
    </main>
  );
}

export default function OpnameDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi params={params} />
    </Suspense>
  );
}
