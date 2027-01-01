import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import "@/app/tema-gelap.css";
import "@/app/shell-koperasi.css";
import "@/app/beranda.css";
import { PembungkusTema } from "@/components/layout/tema";
import { Navbar } from "@/components/beranda/navbar";
import { Logo } from "@/components/beranda/logo";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/akses";
import { UndanganForm } from "./undangan-form";

export const metadata = {
  title: "Undangan | Gudang-KDKMP",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

const PERAN: Record<string, string> = {
  cooperative_admin: "Admin koperasi", manager: "Manajer", cashier: "Kasir", warehouse: "Petugas gudang",
};

type Undangan = { email: string; full_name: string; role: string; cooperative_name: string };

function Kerangka({ gelap, children }: { gelap: boolean; children: React.ReactNode }) {
  return (
    <PembungkusTema awalGelap={gelap}>
      <div className="bd-halaman bd-login-halaman">
        <Navbar halamanLain />
        <main className="bd-login-tengah">
          <div className="bd-login-kartu">
            <Logo ukuran={44} />
            {children}
          </div>
        </main>
      </div>
    </PembungkusTema>
  );
}

async function Isi({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const kuki = await cookies();
  const gelap = kuki.get("tema")?.value === "gelap";

  let u: Undangan | null = null;
  if (/^[A-Za-z0-9_-]{20,100}$/.test(token)) {
    const { data } = await createAdminClient().rpc("get_invitation", { p_token_hash: hashToken(token) });
    u = (data as Undangan | null) ?? null;
  }

  if (!u) {
    return (
      <Kerangka gelap={gelap}>
        <p className="bd-login-sub">Tautan undangan tidak valid, sudah dipakai, atau sudah kedaluwarsa.</p>
        <p className="bd-info">Minta admin mengirim tautan undangan yang baru.</p>
        <p className="bd-login-catatan"><Link href="/login" className="bd-tautan">Ke halaman masuk</Link></p>
      </Kerangka>
    );
  }

  return (
    <Kerangka gelap={gelap}>
      <p className="bd-login-sub">
        Anda diundang sebagai <b>{PERAN[u.role] ?? u.role}</b> di <b>{u.cooperative_name}</b>. Buat kata sandi untuk mengaktifkan akun.
      </p>
      <UndanganForm token={token} nama={u.full_name} email={u.email} />
    </Kerangka>
  );
}

export default function UndanganPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={null}>
      <Isi params={params} />
    </Suspense>
  );
}
