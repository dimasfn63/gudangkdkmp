import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";
import { GantiSandiForm } from "./ganti-sandi-form";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-sm p-4 sm:p-6">
        <Link href="/dashboard" className="text-sm text-[#C8102E] hover:underline">
          &larr; Kembali
        </Link>
        <h1 className="mt-3 mb-4 text-2xl font-bold">Ganti kata sandi</h1>
        <GantiSandiForm />
      </main>
    </>
  );
}

export default function GantiSandiPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
