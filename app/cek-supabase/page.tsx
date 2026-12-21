import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// Halaman sementara untuk memastikan koneksi ke Supabase dan tabel sudah ada.
// HAPUS halaman ini setelah Tahap 1 selesai.

async function HasilCek() {
  let ok = true;
  let pesan = "";

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    ok = false;
    pesan =
      "Variabel NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum terisi.";
  } else {
    try {
      const supabase = await createClient();
      const { error } = await supabase
        .from("cooperatives")
        .select("id", { count: "exact", head: true });
      if (error) {
        ok = false;
        pesan = error.message;
      }
    } catch (e) {
      ok = false;
      pesan = e instanceof Error ? e.message : "Kesalahan tidak diketahui.";
    }
  }

  if (ok) {
    return (
      <p className="mt-4 rounded-md bg-green-100 p-4 text-green-800">
        Terhubung. Tabel koperasi ditemukan.
      </p>
    );
  }

  return (
    <div className="mt-4 rounded-md bg-red-100 p-4 text-red-800">
      <p className="font-semibold">Belum berhasil.</p>
      <p className="mt-1 break-words text-sm">{pesan}</p>
    </div>
  );
}

export default function CekSupabasePage() {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-bold">Cek koneksi Supabase</h1>
      <Suspense fallback={<p className="mt-4">Memeriksa koneksi...</p>}>
        <HasilCek />
      </Suspense>
    </main>
  );
}