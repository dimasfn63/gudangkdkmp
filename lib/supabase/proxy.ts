import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Halaman yang hanya boleh dibuka setelah login.
const HALAMAN_TERLINDUNGI = [
  "/dashboard",
  "/super-admin",
  "/cooperative",
  "/status-pendaftaran",
  "/akun",
];

// Menyegarkan sesi Supabase di setiap permintaan dan mengarahkan
// pengunjung yang belum login dari halaman terlindungi ke /login.
// Ini hanya lapisan pertama; keamanan data tetap dijaga RLS di database.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Jangan menaruh kode lain antara createServerClient dan getClaims.
  const { data } = await supabase.auth.getClaims();
  const sudahLogin = Boolean(data?.claims);
  const path = request.nextUrl.pathname;

  const terlindungi = HALAMAN_TERLINDUNGI.some(
    (p) => path === p || path.startsWith(`${p}/`)
  );

  if (!sudahLogin && terlindungi) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Pengguna yang sudah login tidak perlu melihat beranda/login lagi: arahkan ke pengarah /dashboard.
  if (sudahLogin && (path === "/login" || path === "/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    // Bawa cookie sesi yang baru disegarkan.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}
