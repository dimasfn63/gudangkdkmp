"use client";

export function TombolCetak({ label = "Cetak / simpan PDF" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B] tanpa-cetak"
    >
      {label}
    </button>
  );
}
