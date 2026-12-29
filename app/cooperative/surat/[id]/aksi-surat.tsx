"use client";

import { useActionState } from "react";
import { ubahStatusSurat } from "../actions";
import type { AksiState } from "@/lib/aksi";

export function TombolStatusSurat({ id, ke, label, gelap = false }: { id: string; ke: "draft" | "final" | "archived"; label: string; gelap?: boolean }) {
  const [state, aksi, pending] = useActionState(ubahStatusSurat.bind(null, id, ke), {} as AksiState);
  return (
    <form action={aksi} className="inline-block">
      <button type="submit" disabled={pending}
        className={`rounded-md px-4 py-2 text-sm font-medium disabled:opacity-60 ${gelap ? "bg-slate-800 text-white hover:bg-slate-700" : "border hover:bg-slate-50"}`}>
        {pending ? "..." : label}
      </button>
      {state.error && <p role="alert" className="text-xs text-red-700">{state.error}</p>}
    </form>
  );
}
