"use client";

import { useEffect, useState } from "react";

// Tahun diisi di browser agar tidak terkunci pada tahun saat build dan tidak memicu error hidrasi.
export function Tahun() {
  const [tahun, setTahun] = useState<number | null>(null);
  useEffect(() => setTahun(new Date().getFullYear()), []);
  return <span suppressHydrationWarning>{tahun ?? ""}</span>;
}
