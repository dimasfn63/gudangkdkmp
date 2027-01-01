"use client";

import { useActionState, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import type { HasilTautan } from "./actions";

type Aksi = (prev: HasilTautan, fd: FormData) => Promise<HasilTautan>;
const awal: HasilTautan = {};

export function KotakTautan({ tautan, wa }: { tautan: string; wa: string }) {
  const [salin, setSalin] = useState(false);
  async function salinTautan() {
    try {
      await navigator.clipboard.writeText(tautan);
      setSalin(true);
      setTimeout(() => setSalin(false), 2000);
    } catch {
      window.prompt("Salin tautan berikut:", tautan);
    }
  }
  return (
    <div className="mt-3 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
      <p className="font-medium">Tautan undangan (hanya tampil sekarang)</p>
      <p className="mt-1 break-all rounded bg-white p-2 font-mono text-xs text-slate-800">{tautan}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={salinTautan} className="inline-flex items-center gap-1 rounded-md border bg-white px-3 py-1.5 text-xs font-semibold text-slate-800">
          {salin ? <Check size={14} /> : <Copy size={14} />} {salin ? "Tersalin" : "Salin tautan"}
        </button>
        <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
          <MessageCircle size={14} /> Kirim lewat WhatsApp
        </a>
      </div>
      <p className="mt-2 text-xs">Tautan berlaku 7 hari dan sekali pakai. Jika hilang, buat tautan baru di halaman Undangan.</p>
    </div>
  );
}

function Hasil({ s }: { s: HasilTautan }) {
  return (
    <>
      {s.error && <p role="alert" className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-700">{s.error}</p>}
      {s.selesai && !s.tautan && <p role="status" className="mt-2 rounded-md bg-slate-100 p-2 text-sm text-slate-700">{s.selesai}</p>}
      {s.tautan && s.wa && (
        <>
          {s.selesai && <p className="mt-2 text-sm text-emerald-700">{s.selesai}</p>}
          <KotakTautan tautan={s.tautan} wa={s.wa} />
        </>
      )}
    </>
  );
}

const tombol = "rounded-md px-3 py-1.5 text-sm font-semibold disabled:opacity-60";

export function TombolSetuju({ aksi, id, nama, koperasi, wa, label = "Setujui" }: { aksi: Aksi; id: string; nama: string; koperasi: string; wa: string; label?: string }) {
  const [s, kirim, pending] = useActionState(aksi, awal);
  return (
    <div>
      {!s.tautan && (
        <form action={kirim}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="nama" value={nama} />
          <input type="hidden" name="koperasi" value={koperasi} />
          <input type="hidden" name="wa" value={wa} />
          <button type="submit" disabled={pending} className={`${tombol} bg-emerald-600 text-white`}>
            {pending ? "Memproses..." : label}
          </button>
        </form>
      )}
      <Hasil s={s} />
    </div>
  );
}

export function FormTolak({ aksi, id }: { aksi: Aksi; id: string }) {
  const [buka, setBuka] = useState(false);
  const [s, kirim, pending] = useActionState(aksi, awal);
  if (s.selesai) return <Hasil s={s} />;
  return (
    <div>
      {!buka ? (
        <button type="button" onClick={() => setBuka(true)} className={`${tombol} border border-red-300 text-red-700`}>Tolak</button>
      ) : (
        <form action={kirim} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={id} />
          <input name="alasan" required minLength={3} maxLength={200} placeholder="Alasan penolakan" className="h-9 min-w-48 flex-1 rounded-md border px-2 text-sm" />
          <button type="submit" disabled={pending} className={`${tombol} bg-red-600 text-white`}>{pending ? "..." : "Kirim"}</button>
          <button type="button" onClick={() => setBuka(false)} className={`${tombol} border`}>Batal</button>
        </form>
      )}
      <Hasil s={s} />
    </div>
  );
}

export function TombolSederhana({ aksi, id, label, gaya }: { aksi: Aksi; id: string; label: string; gaya: string }) {
  const [s, kirim, pending] = useActionState(aksi, awal);
  if (s.selesai && !s.tautan) return <Hasil s={s} />;
  return (
    <div>
      {!s.tautan && (
        <form action={kirim}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={pending} className={`${tombol} ${gaya}`}>{pending ? "..." : label}</button>
        </form>
      )}
      <Hasil s={s} />
    </div>
  );
}

export function FormUndanganLangsung({ aksi, koperasi }: { aksi: Aksi; koperasi: { id: string; name: string }[] }) {
  const [s, kirim, pending] = useActionState(aksi, awal);
  const f = "h-9 w-full rounded-md border px-2 text-sm";
  return (
    <div>
      <form action={kirim} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Koperasi
          <select name="cooperative_id" required className={f} defaultValue="">
            <option value="" disabled>Pilih koperasi</option>
            {koperasi.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
        </label>
        <label className="text-sm">Peran
          <select name="role" required className={f} defaultValue="manager">
            <option value="manager">Manajer</option>
            <option value="cooperative_admin">Admin koperasi</option>
            <option value="cashier">Kasir</option>
            <option value="warehouse">Petugas gudang</option>
          </select>
        </label>
        <label className="text-sm">Nama lengkap<input name="full_name" required minLength={3} maxLength={100} className={f} /></label>
        <label className="text-sm">Email<input name="email" type="email" required maxLength={120} className={f} /></label>
        <label className="text-sm sm:col-span-2">WhatsApp (opsional)<input name="whatsapp" type="tel" inputMode="tel" maxLength={20} placeholder="081234567890" className={f} /></label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className={`${tombol} bg-[#C8102E] text-white`}>{pending ? "Membuat..." : "Buat undangan"}</button>
        </div>
      </form>
      <Hasil s={s} />
    </div>
  );
}
