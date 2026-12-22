"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { gantiSandiSchema } from "@/lib/validations/sandi";

const input =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function GantiSandiForm() {
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState(false);
  const [pending, setPending] = useState(false);

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSukses(false);

    const form = e.currentTarget;
    const fd = new FormData(form);
    const hasil = gantiSandiSchema.safeParse({
      password: fd.get("password"),
      konfirmasi: fd.get("konfirmasi"),
    });
    if (!hasil.success) {
      setError(hasil.error.issues[0]?.message ?? "Data tidak valid.");
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({
      password: hasil.data.password,
    });
    setPending(false);

    if (err) {
      setError(
        "Gagal mengganti kata sandi. Keluar, masuk kembali, lalu coba lagi."
      );
      return;
    }
    form.reset();
    setSukses(true);
  }

  return (
    <form onSubmit={kirim} className="space-y-4">
      {error && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {sukses && (
        <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">
          Kata sandi berhasil diganti.
        </div>
      )}
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium">
          Kata sandi baru
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          className={input}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="konfirmasi" className="text-sm font-medium">
          Ulangi kata sandi baru
        </label>
        <input
          id="konfirmasi"
          name="konfirmasi"
          type="password"
          autoComplete="new-password"
          required
          className={input}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Simpan kata sandi baru"}
      </button>
    </form>
  );
}
