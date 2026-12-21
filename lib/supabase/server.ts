import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

// Klien Supabase untuk Server Component, Server Action, dan Route Handler.
// Sesi pengguna dibaca dari cookie.
export async function createClient() {
  // Menunggu permintaan nyata dari pengguna. Pembacaan sesi (yang memakai
  // jam/waktu sekarang) tidak boleh dijalankan saat pra-render saat build.
  await connection();

  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Dipanggil dari Server Component: boleh diabaikan.
            // Penyegaran sesi ditangani oleh proxy.ts.
          }
        },
      },
    }
  );
}