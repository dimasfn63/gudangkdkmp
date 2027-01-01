"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { terimaUndangan, type UndanganState } from "./actions";

const awal: UndanganState = {};

export function UndanganForm({ token, nama, email }: { token: string; nama: string; email: string }) {
  const [state, aksi, pending] = useActionState(terimaUndangan.bind(null, token), awal);
  const [tampil, setTampil] = useState(false);

  if (state.sukses) {
    return (
      <div className="bd-sukses" role="status">
        <CheckCircle2 size={40} />
        <h2>Akun siap digunakan</h2>
        <p>Kata sandi sudah dibuat. Silakan masuk dengan email {email}.</p>
        <Link href="/login" className="bd-btn bd-btn-utama bd-btn-besar">Masuk sekarang</Link>
      </div>
    );
  }

  return (
    <form action={aksi} className="bd-form">
      {state.error && <div role="alert" className="bd-form-galat">{state.error}</div>}
      <div className="bd-form-baris">
        <label htmlFor="email">Email</label>
        <input id="email" value={email} readOnly className="bd-input" />
      </div>
      <div className="bd-form-baris">
        <label htmlFor="full_name">Nama lengkap</label>
        <input id="full_name" name="full_name" defaultValue={nama} required maxLength={100} autoComplete="name" className="bd-input" />
      </div>
      <div className="bd-form-baris">
        <label htmlFor="password">Kata sandi baru</label>
        <div className="bd-input-bungkus">
          <input id="password" name="password" type={tampil ? "text" : "password"} required minLength={8} maxLength={72}
            autoComplete="new-password" className="bd-input" style={{ paddingRight: "2.75rem" }} />
          <button type="button" onClick={() => setTampil((v) => !v)} className="bd-mata"
            aria-label={tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>
            {tampil ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      <div className="bd-form-baris">
        <label htmlFor="konfirmasi">Ulangi kata sandi</label>
        <input id="konfirmasi" name="konfirmasi" type={tampil ? "text" : "password"} required minLength={8} maxLength={72}
          autoComplete="new-password" className="bd-input" />
      </div>
      <button type="submit" disabled={pending} className="bd-btn bd-btn-utama bd-btn-besar bd-penuh">
        {pending ? "Memproses..." : "Buat akun"}
      </button>
    </form>
  );
}
