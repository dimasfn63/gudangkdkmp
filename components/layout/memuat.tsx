import "@/app/memuat.css";

// Layar pemuatan berlogo aplikasi.
// varian "layar": menutupi seluruh layar (dipakai di app/loading.tsx).
// varian "isi": mengisi area konten saja (di dalam shell/sidebar).
export function Memuat({ varian = "layar", teks = "Memuat..." }: { varian?: "layar" | "isi"; teks?: string }) {
  return (
    <div className={`mm-${varian}`} role="status" aria-live="polite" aria-label={teks}>
      <div className="mm-tengah">
        <div className="mm-logo-bungkus">
          <span className="mm-cincin" aria-hidden="true" />
          <img src="/logo-gudang.png" alt="" width={72} height={72} className="mm-logo" />
        </div>
        <p className="mm-nama">Gudang-KDKMP</p>
        <p className="mm-teks">{teks}</p>
      </div>
    </div>
  );
}
