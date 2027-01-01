import { Suspense } from "react";
import Link from "next/link";
import { sesiGudang } from "@/lib/auth/gudang";
import { hariIniJakarta } from "@/lib/format";
import { FormStb } from "../form-stb";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const { koperasi } = await sesiGudang();
  const hariIni = hariIniJakarta();
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/stb" className="text-sm text-[#C8102E] hover:underline">&larr; Riwayat STB</Link>
      <div>
        <h1 className="text-2xl font-bold">Surat Terima Barang</h1>
        <p className="text-sm text-slate-600">Dokumen baru. STB tidak mengubah stok; catat stok lewat menu Penerimaan barang.</p>
      </div>
      <FormStb
        id={null}
        awal={{
          do_number: "", po_number: "", note_date: hariIni, note_time: "", sender_name: "", sender_address: "",
          receiver_name: koperasi.name, paper: "A4", copies: 2, table_rows: "",
          items: [{ item_name: "", spec: "", qty: "", unit: "", condition: "Baik", remarks: "" }],
        }}
      />
    </main>
  );
}

export default function Halaman() {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi /></Suspense>;
}
