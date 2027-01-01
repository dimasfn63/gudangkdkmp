import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import "@/app/tema-gelap.css";
import "@/app/shell-koperasi.css";
import "@/app/beranda.css";
import { PembungkusTema } from "@/components/layout/tema";
import { Navbar } from "@/components/beranda/navbar";
import { Logo } from "@/components/beranda/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Masuk | Gudang-KDKMP" };

function Isi({ gelap }: { gelap: boolean }) {
  return (
    <PembungkusTema awalGelap={gelap}>
      <div className="bd-halaman bd-login-halaman">
        <Navbar halamanLain />
        <main className="bd-login-tengah">
          <div className="bd-login-kartu">
            <Logo ukuran={44} />
            <p className="bd-login-sub">Masuk ke akun koperasi Anda</p>
            <LoginForm />
            <p className="bd-login-catatan">Belum punya akun? <Link href="/daftar" className="bd-tautan">Ajukan akses</Link></p>
          </div>
        </main>
      </div>
    </PembungkusTema>
  );
}

// Tema diambil dari cookie yang sama dengan dashboard dan beranda.
async function DenganTema() {
  const kuki = await cookies();
  return <Isi gelap={kuki.get("tema")?.value === "gelap"} />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Isi gelap={false} />}>
      <DenganTema />
    </Suspense>
  );
}
