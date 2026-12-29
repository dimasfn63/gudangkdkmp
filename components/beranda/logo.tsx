import { NAMA_APP } from "./data";

export function Logo({ ukuran = 36, teks = true }: { ukuran?: number; teks?: boolean }) {
  return (
    <span className="bd-logo">
      <img src="/logo-gudang.png" alt="" width={ukuran} height={ukuran} style={{ width: ukuran, height: ukuran }} />
      {teks && <b>{NAMA_APP}</b>}
    </span>
  );
}
