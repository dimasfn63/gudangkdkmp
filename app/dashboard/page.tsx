import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Halaman pengarah: menentukan tujuan pengguna setelah login
// berdasarkan peran dan status koperasinya.
async function Pengarah(): Promise<never> {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: superAdmin } = await supabase.rpc("is_platform_admin");
  if (superAdmin === true) redirect("/super-admin");

  // Berkat RLS, pengguna biasa hanya melihat koperasi aktif miliknya sendiri.
  const { data: aktif } = await supabase
    .from("cooperatives")
    .select("id")
    .eq("status", "active")
    .limit(1);
  if (aktif && aktif.length > 0) redirect("/cooperative/dashboard");

  redirect("/status-pendaftaran");
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Pengarah />
    </Suspense>
  );
}
