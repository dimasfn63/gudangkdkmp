import { BarChart3, Boxes, Receipt, TrendingUp } from "lucide-react";

// Ilustrasi saja: angka dan bentuk di sini bukan data koperasi mana pun.
const BATANG = [38, 52, 44, 68, 57, 80, 72];
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const STOK = [
  { nama: "Barang contoh A", persen: 82 },
  { nama: "Barang contoh B", persen: 46 },
  { nama: "Barang contoh C", persen: 18 },
];

export function MockupDashboard() {
  return (
    <figure className="bd-mock" aria-label="Ilustrasi tampilan dashboard Gudang-KDKMP">
      <div className="bd-mock-bar">
        <i /><i /><i />
        <span>Ringkasan</span>
        <em>Ilustrasi tampilan, bukan data nyata</em>
      </div>
      <div className="bd-mock-isi">
        <aside className="bd-mock-side" aria-hidden>
          {["Ringkasan", "Kasir", "Stok", "Laporan", "Anggota"].map((t, i) => (
            <span key={t} data-on={i === 0 ? "true" : "false"}>{t}</span>
          ))}
        </aside>
        <div className="bd-mock-utama">
          <div className="bd-mock-kartu3">
            <div><small><TrendingUp size={12} /> Penjualan hari ini</small><b>Rp 0.000.000</b><span>contoh</span></div>
            <div><small><Receipt size={12} /> Transaksi</small><b>00</b><span>contoh</span></div>
            <div><small><Boxes size={12} /> Stok menipis</small><b>0 barang</b><span>contoh</span></div>
          </div>
          <div className="bd-mock-baris">
            <div className="bd-mock-panel">
              <small><BarChart3 size={12} /> Aktivitas 7 hari</small>
              <div className="bd-mock-grafik" aria-hidden>
                {BATANG.map((v, i) => (
                  <div key={i}><span style={{ height: `${v}%` }} /><em>{HARI[i]}</em></div>
                ))}
              </div>
            </div>
            <div className="bd-mock-panel">
              <small><Boxes size={12} /> Informasi stok</small>
              {STOK.map((s) => (
                <div key={s.nama} className="bd-mock-stok">
                  <span>{s.nama}</span>
                  <div><i style={{ width: `${s.persen}%` }} data-rendah={s.persen < 25 ? "true" : "false"} /></div>
                </div>
              ))}
            </div>
          </div>
          <div className="bd-mock-panel">
            <small><Receipt size={12} /> Ringkasan transaksi</small>
            {[1, 2, 3].map((n) => (
              <div key={n} className="bd-mock-trx"><span>Transaksi contoh {n}</span><b>Rp 000.000</b></div>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
