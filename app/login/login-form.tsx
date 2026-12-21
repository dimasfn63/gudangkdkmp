"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { login, type LoginState } from "./actions";

const keadaanAwal: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, keadaanAwal);
  const [tampil, setTampil] = useState(false);

  const kelasInput =
    "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {state.error}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="email" className="text-sm font-medium text-[#263238]">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className={kelasInput}
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="password"
          className="text-sm font-medium text-[#263238]"
        >
          Kata sandi
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={tampil ? "text" : "password"}
            autoComplete="current-password"
            required
            className={`${kelasInput} pr-10`}
          />
          <button
            type="button"
            onClick={() => setTampil((v) => !v)}
            aria-label={tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700"
          >
            {tampil ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        disabled={pending}
        className="w-full bg-[#C8102E] text-white hover:bg-[#8F001B]"
      >
        {pending ? "Memproses..." : "Masuk"}
      </Button>
    </form>
  );
}
