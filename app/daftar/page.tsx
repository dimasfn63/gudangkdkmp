import { Suspense } from "react";
import { cookies } from "next/headers";
import "@/app/tema-gelap.css";
import "@/app/shell-koperasi.css";
import "@/app/beranda.css";
import { PembungkusTema } from "@/components/layout/tema";
import { Navbar } from "@/components/beranda/navbar";
import { Logo } from "@/components/beranda/logo";
import { DaftarForm } from "./daftar-form";

export const metadata = { title: "Ajukan Akses | Gudang-KDKMP" };

function Isi({ gelap }: { gelap: boolean }) {
  return (
    <PembungkusTema awalGelap={gelap}>
      <div className="bd-halaman bd-login-halaman">
        <Navbar halamanLain />
        <main className="bd-login-tengah">
          <div className="bd-login-kartu bd-kartu-lebar">
            <Logo ukuran={44} />
            <p className="bd-login-sub">Ajukan akses untuk koperasi Anda. Admin akan memeriksa lalu mengirim tautan undangan.</p>
            <DaftarForm />
            <p className="bd-login-catatan">Sudah punya akun? <a href="/login" className="bd-tautan">Masuk</a></p>
          </div>
        </main>
      </div>
    </PembungkusTema>
  );
}

async function DenganTema() {
  const kuki = await cookies();
  return <Isi gelap={kuki.get("tema")?.value === "gelap"} />;
}

export default function DaftarPage() {
  return (
    <Suspense fallback={<Isi gelap={false} />}>
      <DenganTema />
    </Suspense>
  );
}
