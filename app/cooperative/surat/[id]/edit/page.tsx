import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { sesiManajer } from "@/lib/auth/manajer";
import { idSchema } from "@/lib/validations/gudang";
import { FormSurat } from "../../form-surat";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { supabase, koperasi } = await sesiManajer();
  const { data: s } = await supabase.from("letters").select("*").eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!s) notFound();
  if (s.status !== "draft") redirect(`/cooperative/surat/${id}`);
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href={`/cooperative/surat/${id}`} className="text-sm text-[#C8102E] hover:underline">&larr; Pratinjau</Link>
      <h1 className="text-2xl font-bold">Ubah surat</h1>
      <FormSurat
        id={id}
        awal={{
          letter_number: s.letter_number, attachment: s.attachment ?? "", subject: s.subject, recipient: s.recipient,
          place: s.place ?? "", letter_date: s.letter_date, body: s.body, signer_name: s.signer_name ?? "",
          signer_title: s.signer_title ?? "", cc: s.cc ?? "",
        }}
      />
    </main>
  );
}

export default function Halaman({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi params={params} /></Suspense>;
}
