import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { sesiGudang } from "@/lib/auth/gudang";
import { idSchema } from "@/lib/validations/gudang";
import { adalahKertas } from "@/lib/dokumen";
import { FormStb } from "../../form-stb";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { supabase, koperasi } = await sesiGudang();
  const { data: n } = await supabase.from("delivery_notes").select("*").eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!n) notFound();
  if (n.status === "void") redirect(`/cooperative/stb/${id}`);
  const { data: it } = await supabase.from("delivery_note_items")
    .select("item_name, spec, qty, unit, condition, remarks").eq("note_id", id).order("line_no");
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href={`/cooperative/stb/${id}`} className="text-sm text-[#C8102E] hover:underline">&larr; Pratinjau</Link>
      <h1 className="text-2xl font-bold">Ubah Surat Terima Barang</h1>
      <FormStb
        id={id}
        awal={{
          do_number: n.do_number ?? "", po_number: n.po_number ?? "", note_date: n.note_date,
          note_time: n.note_time ?? "", sender_name: n.sender_name ?? "", sender_address: n.sender_address ?? "",
          receiver_name: n.receiver_name, paper: adalahKertas(n.paper) ? n.paper : "A4", copies: n.copies,
          table_rows: n.table_rows ? String(n.table_rows) : "",
          items: (it ?? []).map((x) => ({
            item_name: x.item_name, spec: x.spec ?? "", qty: String(Number(x.qty)).replace(".", ","),
            unit: x.unit ?? "", condition: x.condition ?? "", remarks: x.remarks ?? "",
          })),
        }}
      />
    </main>
  );
}

export default function Halaman({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi params={params} /></Suspense>;
}
