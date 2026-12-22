import { createClient } from "@supabase/supabase-js";

// Klien dengan SECRET KEY: melewati RLS dan dapat membuat akun pengguna.
// HANYA boleh diimpor dari Server Action / kode server.
// Jangan pernah memberi awalan NEXT_PUBLIC_ pada kunci ini.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    throw new Error("SUPABASE_SECRET_KEY belum diisi di environment.");
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
