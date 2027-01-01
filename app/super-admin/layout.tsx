import { Suspense } from "react";
import { cookies } from "next/headers";
import "@/app/tema-gelap.css";
import "@/app/shell-koperasi.css";
import { PembungkusTema, TombolTemaMengambang } from "@/components/layout/tema";
import { Memuat } from "@/components/layout/memuat";

async function Pembungkus({ children }: { children: React.ReactNode }) {
  const kuki = await cookies();
  const gelap = kuki.get("tema")?.value === "gelap";
  return (
    <PembungkusTema awalGelap={gelap}>
      {children}
      <TombolTemaMengambang />
    </PembungkusTema>
  );
}

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Memuat varian="layar" />}>
      <Pembungkus>{children}</Pembungkus>
    </Suspense>
  );
}
