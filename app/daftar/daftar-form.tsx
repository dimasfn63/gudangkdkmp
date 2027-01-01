"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { ajukanAkses, type DaftarState } from "./actions";

const awal: DaftarState = {};

function Baris({ id, label, nilai, defaultValue, ...rest }: { id: string; label: string; nilai?: Record<string, string> } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="bd-form-baris">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} className="bd-input" required defaultValue={nilai?.[id] ?? defaultValue} {...rest} />
    </div>
  );
}

export function DaftarForm() {
  const [state, aksi, pending] = useActionState(ajukanAkses, awal);

  if (state.sukses) {
    return (
      <div className="bd-sukses" role="status">
        <CheckCircle2 size={40} />
        <h2>Pengajuan terkirim</h2>
        <p>
          Terima kasih. Admin akan memeriksa data Anda. Jika disetujui, tautan undangan untuk membuat kata sandi
          akan dikirim ke nomor WhatsApp yang Anda isi.
        </p>
        <Link href="/" className="bd-btn bd-btn-garis">Kembali ke beranda</Link>
      </div>
    );
  }

  return (
    <form action={aksi} className="bd-form">
      {state.error && <div role="alert" className="bd-form-galat">{state.error}</div>}

      <Baris nilai={state.nilai} id="full_name" label="Nama lengkap" autoComplete="name" maxLength={100} />
      <Baris nilai={state.nilai} id="cooperative_name" label="Nama koperasi" placeholder="Contoh: KDKMP Sukorame" maxLength={120} />
      <div className="bd-form-dua">
        <Baris nilai={state.nilai} id="village" label="Desa / kelurahan" maxLength={80} />
        <Baris nilai={state.nilai} id="district" label="Kecamatan" maxLength={80} />
      </div>
      <div className="bd-form-dua">
        <Baris nilai={state.nilai} id="regency" label="Kabupaten / kota" defaultValue="Gresik" maxLength={80} />
        <Baris nilai={state.nilai} id="province" label="Provinsi" defaultValue="Jawa Timur" maxLength={80} />
      </div>
      <Baris nilai={state.nilai} id="whatsapp" label="Nomor WhatsApp" type="tel" inputMode="tel" autoComplete="tel" placeholder="081234567890" maxLength={20} />
      <Baris nilai={state.nilai} id="email" label="Email" type="email" autoComplete="email" maxLength={120} />

      {/* Kolom jebakan untuk bot; disembunyikan dari pengguna. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", height: 0, overflow: "hidden" }}>
        <label htmlFor="website">Jangan diisi</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <button type="submit" disabled={pending} className="bd-btn bd-btn-utama bd-btn-besar bd-penuh">
        {pending ? "Mengirim..." : "Kirim pengajuan"}
      </button>
      <p className="bd-form-catatan">Data hanya dipakai untuk memverifikasi pengajuan akses.</p>
    </form>
  );
}
