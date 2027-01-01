import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sesiManajer } from "@/lib/auth/manajer";
import { formatRupiah, hariIniJakarta } from "@/lib/format";
import { idSchema } from "@/lib/validations/gudang";
import { BatalAlasan } from "@/components/layout/batal-alasan";
import { FormSimpanan, FormUbahAnggota } from "../anggota-forms";
import { batalkanSimpanan, catatSimpanan, ubahAnggota } from "../actions";
import { Memuat } from "@/components/layout/memuat";

const NAMA_JENIS: Record<string, string> = { pokok: "Pokok", wajib: "Wajib", sukarela: "Sukarela" };

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { supabase, koperasi } = await sesiManajer();
  const hariIni = hariIniJakarta();

  const [{ data: a }, { data: s }, { data: riwayat }, { data: pinjaman }] = await Promise.all([
    supabase.from("members").select("id, member_number, name, phone, address, joined_at, status")
      .eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle(),
    supabase.from("member_savings").select("pokok, wajib, sukarela, total").eq("member_id", id).maybeSingle(),
    supabase.from("savings_transactions")
      .select("id, kind, direction, amount, tx_date, note, voided_at, void_reason")
      .eq("member_id", id).order("tx_date", { ascending: false }).order("created_at", { ascending: false }).limit(100),
    supabase.from("loan_status")
      .select("id, loan_number, principal, outstanding, overdue_amount, status")
      .eq("member_id", id).order("start_date", { ascending: false }).limit(50),
  ]);
  if (!a) notFound();

  const Kotak = ({ judul, nilai }: { judul: string; nilai: number }) => (
    <div className="rounded-lg border bg-white p-3">
      <p className="text-xs text-slate-500">{judul}</p>
      <p className="font-semibold">{formatRupiah(nilai)}</p>
    </div>
  );

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/anggota" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar anggota</Link>
      <div>
        <h1 className="text-2xl font-bold">{a.name}</h1>
        <p className="text-sm text-slate-600">
          {a.member_number} · bergabung {a.joined_at}
          {a.status === "inactive" && " · nonaktif"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Kotak judul="Pokok" nilai={Number(s?.pokok ?? 0)} />
        <Kotak judul="Wajib" nilai={Number(s?.wajib ?? 0)} />
        <Kotak judul="Sukarela" nilai={Number(s?.sukarela ?? 0)} />
        <Kotak judul="Total simpanan" nilai={Number(s?.total ?? 0)} />
      </div>

      {a.status === "active" && <FormSimpanan aksi={catatSimpanan.bind(null, id)} hariIni={hariIni} />}

      <section className="space-y-2">
        <h2 className="font-semibold">Riwayat simpanan</h2>
        {(riwayat ?? []).length === 0 && (
          <p className="rounded-lg border bg-white p-3 text-sm text-slate-600">Belum ada transaksi simpanan.</p>
        )}
        {(riwayat ?? []).map((t) => (
          <div key={t.id} className="space-y-1 rounded-lg border bg-white p-3 text-sm">
            <div className={`flex justify-between gap-3 ${t.voided_at ? "text-slate-400 line-through" : ""}`}>
              <span>
                {t.tx_date} · {NAMA_JENIS[t.kind] ?? t.kind} · {t.direction === "setor" ? "Setor" : "Tarik"}
                {t.note ? ` · ${t.note}` : ""}
              </span>
              <b className={t.direction === "setor" ? "" : "text-[#C8102E]"}>
                {t.direction === "setor" ? "+" : "−"} {formatRupiah(t.amount)}
              </b>
            </div>
            {t.voided_at && <p className="text-xs text-slate-500">Dibatalkan: {t.void_reason}</p>}
            {!t.voided_at && (
              <BatalAlasan
                aksi={batalkanSimpanan.bind(null, id, t.id)}
                label="Batalkan"
                konfirmasi="Batalkan transaksi simpanan ini?"
              />
            )}
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Pinjaman</h2>
          {a.status === "active" && (
            <Link href={`/cooperative/pinjaman/baru?anggota=${id}`} className="text-sm text-[#C8102E] hover:underline">
              + Pinjaman baru
            </Link>
          )}
        </div>
        {(pinjaman ?? []).length === 0 && (
          <p className="rounded-lg border bg-white p-3 text-sm text-slate-600">Belum ada pinjaman.</p>
        )}
        {(pinjaman ?? []).map((p) => (
          <Link key={p.id} href={`/cooperative/pinjaman/${p.id}`}
            className="flex justify-between gap-3 rounded-lg border bg-white p-3 text-sm hover:bg-slate-50">
            <span>{p.loan_number} · pokok {formatRupiah(p.principal)}</span>
            <span className="text-right">
              {p.status === "active" ? `sisa ${formatRupiah(p.outstanding)}` : p.status === "paid" ? "Lunas" : "Dibatalkan"}
              {Number(p.overdue_amount) > 0 && <b className="block text-xs text-[#C8102E]">menunggak {formatRupiah(p.overdue_amount)}</b>}
            </span>
          </Link>
        ))}
      </section>

      <FormUbahAnggota
        aksi={ubahAnggota.bind(null, id)}
        awalData={{ name: a.name, phone: a.phone, address: a.address, status: a.status }}
      />
    </main>
  );
}

export default function AnggotaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi params={params} />
    </Suspense>
  );
}
