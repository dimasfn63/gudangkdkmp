import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { idSchema } from "@/lib/validations/stok";
import { BarangForm } from "../../../barang-form";
import { ubahBarang } from "../../../actions";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const { data: barang } = await supabase
    .from("items")
    .select("id, name, category, unit, buy_price, sell_price, min_stock, status, notes")
    .eq("id", id)
    .eq("cooperative_id", koperasi.id)
    .maybeSingle();

  if (!barang) notFound();

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="stok" />
      <main className="mx-auto max-w-2xl p-4 sm:p-6">
        <Link
          href={`/cooperative/stok/barang/${id}`}
          className="text-sm text-[#C8102E] hover:underline"
        >
          &larr; Kembali ke barang
        </Link>
        <h1 className="mt-3 mb-4 text-2xl font-bold">Ubah data barang</h1>
        <BarangForm
          action={ubahBarang.bind(null, id)}
          awal={barang}
          labelTombol="Simpan perubahan"
          batalHref={`/cooperative/stok/barang/${id}`}
        />
      </main>
    </>
  );
}

export default function UbahBarangPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi params={params} />
    </Suspense>
  );
}
