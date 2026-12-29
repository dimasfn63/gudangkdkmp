"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { login, type LoginState } from "./actions";

const keadaanAwal: LoginState = {};

// Gaya memakai kelas bd-* (CSS biasa) agar tampil benar di mode terang dan gelap.
export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, keadaanAwal);
  const [tampil, setTampil] = useState(false);

  return (
    <form action={formAction} className="bd-form">
      {state.error && <div role="alert" className="bd-form-galat">{state.error}</div>}

      <div className="bd-form-baris">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="bd-input" />
      </div>

      <div className="bd-form-baris">
        <label htmlFor="password">Kata sandi</label>
        <div className="bd-input-bungkus">
          <input
            id="password"
            name="password"
            type={tampil ? "text" : "password"}
            autoComplete="current-password"
            required
            className="bd-input"
            style={{ paddingRight: "2.75rem" }}
          />
          <button
            type="button"
            onClick={() => setTampil((v) => !v)}
            aria-label={tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            className="bd-mata"
          >
            {tampil ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      <button type="submit" disabled={pending} className="bd-btn bd-btn-utama bd-btn-besar bd-penuh">
        {pending ? "Memproses..." : "Masuk"}
      </button>
    </form>
  );
}
