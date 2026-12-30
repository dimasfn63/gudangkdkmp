import "./dokumen.css";
import { KERTAS, barisOtomatis, salinanEfektif, tanggalIndo, type Kertas, type Kop } from "@/lib/dokumen";
import { formatAngka } from "@/lib/format";

export type StbData = {
  do_number: string | null;
  po_number: string | null;
  note_date: string;
  note_time: string | null;
  sender_name: string | null;
  sender_address: string | null;
  receiver_name: string;
  paper: Kertas;
  copies: number;
  table_rows: number | null;
  items: { item_name: string; spec: string | null; qty: number | string; unit: string | null; condition: string | null; remarks: string | null }[];
};

function Salinan({ d, baris, semua = false }: { d: StbData; baris: number; semua?: boolean }) {
  const kosong = Math.max(0, baris - d.items.length);
  return (
    <section className="stb-salinan" style={semua ? undefined : { flex: "1 1 0", minHeight: 0 }}>
      <div className="stb-kepala">
        <div className="stb-logo">
          <img src="/logo-agrinas.png" alt="Agrinas Pangan Nusantara" />
        </div>
        <div className="stb-judul">SURAT TERIMA BARANG</div>
      </div>
      <div className="stb-info">
        <div className="baris"><span>No DO</span><span>: {d.do_number ?? ""}</span></div>
        <div className="baris"><span>Jam</span><span>: {d.note_time ? `${d.note_time.replace(":", ".")} WIB` : ""}</span></div>
        <div className="baris"><span>No PO</span><span>: {d.po_number ?? ""}</span></div>
        <div className="baris"><span>Alamat Pengirim</span><span>: {d.sender_address ?? ""}</span></div>
        <div className="baris"><span>Tanggal</span><span>: {tanggalIndo(d.note_date)}</span></div>
        <div className="baris"><span /><span /></div>
        <div className="baris"><span>Pengirim Barang</span><span>: {d.sender_name ?? ""}</span></div>
        <div className="baris"><span /><span /></div>
        <div className="baris penuh"><span>Penerima Barang</span><span>: {d.receiver_name}</span></div>
      </div>
      <table className="stb-tabel">
        <colgroup>
          <col style={{ width: "6%" }} /><col style={{ width: "25%" }} /><col style={{ width: "24%" }} />
          <col style={{ width: "10%" }} /><col style={{ width: "9%" }} /><col style={{ width: "10%" }} /><col style={{ width: "16%" }} />
        </colgroup>
        <thead>
          <tr><th>No</th><th>Nama Barang</th><th>Spesifikasi</th><th>Jumlah</th><th>Satuan</th><th>Kondisi</th><th>Keterangan</th></tr>
        </thead>
        <tbody>
          {d.items.map((it, i) => (
            <tr key={i}>
              <td className="c">{i + 1}</td>
              <td className="t">{it.item_name}</td>
              <td className="t">{it.spec}</td>
              <td className="r">{formatAngka(it.qty)}</td>
              <td className="c">{it.unit}</td>
              <td className="c">{it.condition}</td>
              <td className="t">{it.remarks}</td>
            </tr>
          ))}
          {Array.from({ length: kosong }).map((_, i) => (
            <tr key={`k${i}`}><td /><td /><td /><td /><td /><td /><td /></tr>
          ))}
        </tbody>
      </table>
      <div className="stb-ttd">
        <div><span>Dibuat Oleh,</span><i /></div>
        <div><span>Diterima Oleh,</span><i /></div>
      </div>
    </section>
  );
}

// Satu lembar kertas berisi 1 atau 2 salinan identik (arsip dan pengirim).
// Logo kepala STB tetap logo Agrinas Pangan Nusantara (public/logo-agrinas.png); kop koperasi dipakai untuk surat.
export function StbKertas({ d }: { d: StbData; kop?: Kop }) {
  const k = KERTAS[d.paper];
  const n = salinanEfektif(d.paper, d.copies);
  const otomatis = barisOtomatis(d.paper, d.copies);
  const baris = Math.max(d.table_rows ?? otomatis, d.items.length);
  const perluLebih = d.items.length > (d.table_rows ?? otomatis);
  const gaya = `@page{size:${k.lebar}mm ${k.tinggi}mm;margin:0}`;

  // Barang melebihi kapasitas satu salinan: tiap salinan dicetak di lembar sendiri agar tidak terpotong.
  if (perluLebih) {
    return (
      <>
        <style>{gaya}</style>
        <div className="dk-layar">
          {Array.from({ length: n }).map((_, i) => (
            <div
              key={i}
              className="dk-lembar"
              style={{ width: `${k.lebar}mm`, minHeight: `${k.tinggi - 1}mm`, padding: "6mm", marginBottom: "4mm", overflow: "visible", pageBreakAfter: i < n - 1 ? "always" : "auto" }}
            >
              <Salinan d={d} baris={baris} semua />
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <style>{gaya}</style>
      <div className="dk-layar">
        <div className="dk-lembar" style={{ width: `${k.lebar}mm`, height: `${k.tinggi - 1}mm`, padding: "6mm", display: "flex", flexDirection: "column" }}>
          {Array.from({ length: n }).map((_, i) => (
            <Salinan key={i} d={d} baris={baris} />
          ))}
        </div>
      </div>
    </>
  );
}
