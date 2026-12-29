import { Suspense } from "react";
import { cookies } from "next/headers";
import "@/app/tema-gelap.css";
import "@/app/shell-koperasi.css";
import "@/app/beranda.css";
import { PembungkusTema } from "@/components/layout/tema";
import { Navbar } from "@/components/beranda/navbar";
import { CaraKerja, Cta, FiturAplikasi, Footer, Hero, Manfaat, Tentang } from "@/components/beranda/bagian";

export const metadata = {
  title: "Gudang-KDKMP | Sistem Informasi Manajemen Koperasi",
  description:
    "Gudang-KDKMP membantu koperasi mengelola operasional, transaksi, persediaan barang, anggota, dan laporan dalam satu aplikasi terintegrasi.",
};

function Isi({ gelap }: { gelap: boolean }) {
  return (
    <PembungkusTema awalGelap={gelap}>
      <div className="bd-halaman">
        <Navbar />
        <main>
          <Hero />
          <Tentang />
          <FiturAplikasi />
          <Manfaat />
          <CaraKerja />
          <Cta />
        </main>
        <Footer />
      </div>
    </PembungkusTema>
  );
}

// Tema diambil dari cookie yang sama dengan dashboard, jadi tidak ada kedipan terang-gelap.
async function DenganTema() {
  const kuki = await cookies();
  return <Isi gelap={kuki.get("tema")?.value === "gelap"} />;
}

export default function BerandaPage() {
  return (
    <Suspense fallback={<Isi gelap={false} />}>
      <DenganTema />
    </Suspense>
  );
}
