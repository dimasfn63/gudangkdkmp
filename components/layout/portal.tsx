"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTema } from "@/components/layout/tema";

// Menaruh isi di <body> agar elemen "fixed" (laci, bilah bawah, pencarian) tidak terpengaruh
// oleh pembungkus mana pun, tetapi tetap mengikuti tema terang/gelap.
export function Portal({ children }: { children: React.ReactNode }) {
  const [siap, setSiap] = useState(false);
  const { gelap } = useTema();
  useEffect(() => setSiap(true), []);
  if (!siap) return null;
  return createPortal(
    <div className={`gk-vars gk-portal ${gelap ? "tema-gelap" : ""}`}>{children}</div>,
    document.body
  );
}
