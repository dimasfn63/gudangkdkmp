import { Suspense } from "react";
import Link from "next/link";
import { sesiGudang } from "@/lib/auth/gudang";
import { bersihkanCari, tanggalIndo } from "@/lib/dokumen";
import { formatAngka } from "@/lib/format";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ searchParams }: { searchParams: Promise<{ q?: string; tgl?: string; batal?: string }> }) {
  const sp = await searchParams;
  const { supabase, koperasi } = await sesiGudang();
  const q = bersihkanCari(sp.q);
  const tgl = /^\d{4}-\d{2}-\d{2}$/.test(sp.tgl ?? "") ? sp.tgl! : "";
  const tampilBatal = sp.batal === "1";

  let kueri = supabase
    .from("delivery_notes")
    .select("id, do_number, po_number, note_date, sender_name, receiver_name, status, delivery_note_items(item_name, qty, unit)")
    .eq("cooperative_id", koperasi.id)
    .order("note_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (!tampilBatal) kueri = kueri.eq("status", "active");
  if (tgl) kueri = kueri.eq("note_date", tgl);
  if (q) kueri = kueri.or(`do_number.ilike.%${q}%,po_number.ilike.%${q}%,sender_name.ilike.%${q}%,receiver_name.ilike.%${q}%`);
  const { data: daftar, error } = await kueri;

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Surat Terima Barang</h1>
        <Link href="/cooperative/stb/baru" className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]">+ STB baru</Link>
      </div>
      <form className="grid gap-2 rounded-lg border bg-white p-3 sm:grid-cols-[1fr_auto_auto_auto]" method="get">
        <input name="q" defaultValue={q} placeholder="Cari No DO, No PO, pengirim, penerima" className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
        <input name="tgl" type="date" defaultValue={tgl} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="batal" value="1" defaultChecked={tampilBatal} /> Tampilkan yang dibatalkan</label>
        <button className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50">Cari</button>
      </form>
      {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL Paket C sudah dijalankan.</p>}
      {!error && (daftar ?? []).length === 0 && <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">Belum ada STB. Klik + STB baru.</p>}
      <div className="space-y-2">
        {(daftar ?? []).map((n) => {
          const it = (n.delivery_note_items ?? []) as { item_name: string; qty: number; unit: string | null }[];
          return (
            <Link key={n.id} href={`/cooperative/stb/${n.id}`} className="block rounded-lg border bg-white p-3 text-sm hover:bg-slate-50">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">
                  {tanggalIndo(n.note_date)}{n.do_number ? ` · DO ${n.do_number}` : ""}{n.po_number ? ` · PO ${n.po_number}` : ""}
                  {n.status === "void" && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs">Dibatalkan</span>}
                </p>
                <span className="shrink-0 text-xs text-slate-500">{it.length} barang</span>
              </div>
              <p className="text-xs text-slate-600">{n.sender_name ? `Dari ${n.sender_name} · ` : ""}Penerima {n.receiver_name}</p>
              <p className="truncate text-xs text-slate-500">{it.slice(0, 3).map((x) => `${x.item_name} ${formatAngka(x.qty)}${x.unit ? ` ${x.unit}` : ""}`).join(", ")}{it.length > 3 ? ", ..." : ""}</p>
            </Link>
          );
        })}
      </div>
    </main>
  );
}

export default function Halaman({ searchParams }: { searchParams: Promise<{ q?: string; tgl?: string; batal?: string }> }) {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi searchParams={searchParams} /></Suspense>;
}
