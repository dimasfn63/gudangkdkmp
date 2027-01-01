import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Logo } from "./logo";
import { Tahun } from "./tahun";
import { MockupDashboard } from "./mockup-dashboard";
import { KATEGORI, KEUNGGULAN, LANGKAH, MANFAAT, MENU, NAMA_APP } from "./data";

function Judul({ label, judul, isi }: { label: string; judul: string; isi?: string }) {
  return (
    <div className="bd-judul">
      <span>{label}</span>
      <h2>{judul}</h2>
      {isi && <p>{isi}</p>}
    </div>
  );
}

export function Hero() {
  return (
    <section id="beranda" className="bd-hero">
      <div className="bd-wadah bd-hero-grid">
        <div className="bd-hero-teks">
          <span className="bd-pil">Sistem Informasi Manajemen Koperasi</span>
          <h1>Digitalisasi Pengelolaan Koperasi dalam Satu Platform</h1>
          <p>
            {NAMA_APP} membantu koperasi mengelola operasional, transaksi, persediaan barang, anggota, dan laporan
            secara lebih terstruktur melalui satu aplikasi terintegrasi.
          </p>
          <div className="bd-hero-aksi">
            <Link href="/login" className="bd-btn bd-btn-utama bd-btn-besar">Masuk ke Aplikasi <ArrowRight size={18} /></Link>
            <a href="#fitur" className="bd-btn bd-btn-garis bd-btn-besar">Jelajahi Fitur</a>
          </div>
        </div>
        <MockupDashboard />
      </div>
    </section>
  );
}

export function Tentang() {
  return (
    <section id="tentang" className="bd-bagian">
      <div className="bd-wadah">
        <Judul
          label="Tentang Aplikasi"
          judul="Mengenal Gudang-KDKMP"
          isi="Gudang-KDKMP merupakan platform digital untuk mendukung pengelolaan kegiatan operasional koperasi. Aplikasi ini dirancang agar aktivitas administrasi dan operasional dapat dilakukan secara lebih sistematis, terintegrasi, dan mudah dipantau."
        />
        <div className="bd-grid3">
          {KEUNGGULAN.map((k) => (
            <div key={k.judul} className="bd-kartu">
              <span className="bd-ikon"><k.ikon size={22} /></span>
              <h3>{k.judul}</h3>
              <p>{k.isi}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FiturAplikasi() {
  return (
    <section id="fitur" className="bd-bagian bd-alt">
      <div className="bd-wadah">
        <Judul label="Fitur" judul="Fitur Aplikasi" isi="Modul yang tersedia untuk mendukung kegiatan koperasi, dikelompokkan sesuai kebutuhan kerja." />
        {KATEGORI.map((kat) => (
          <div key={kat.id} className="bd-kategori">
            <h3 className="bd-kategori-judul">{kat.nama}</h3>
            <div className="bd-grid-fitur">
              {kat.fitur.map((f) => (
                <article key={f.judul} className="bd-kartu bd-kartu-fitur">
                  <span className="bd-ikon"><f.ikon size={20} /></span>
                  <h4>{f.judul}</h4>
                  <p>{f.isi}</p>
                </article>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Manfaat() {
  return (
    <section id="manfaat" className="bd-bagian">
      <div className="bd-wadah">
        <Judul label="Manfaat" judul="Membantu Koperasi Bekerja Lebih Efisien" />
        <div className="bd-grid3">
          {MANFAAT.map((m) => (
            <div key={m.judul} className="bd-manfaat">
              <span className="bd-centang"><Check size={16} /></span>
              <div>
                <h3>{m.judul}</h3>
                <p>{m.isi}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CaraKerja() {
  return (
    <section id="cara-kerja" className="bd-bagian bd-alt">
      <div className="bd-wadah">
        <Judul label="Cara Kerja" judul="Alur Penggunaan Aplikasi" isi="Lima langkah sederhana dari masuk hingga memantau laporan." />
        <ol className="bd-langkah">
          {LANGKAH.map((l, i) => (
            <li key={l.judul} className="bd-kartu">
              <span className="bd-nomor">{i + 1}</span>
              <span className="bd-ikon"><l.ikon size={20} /></span>
              <h3>{l.judul}</h3>
              <p>{l.isi}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Cta() {
  return (
    <section className="bd-bagian">
      <div className="bd-wadah">
        <div className="bd-cta">
          <h2>Mulai Kelola Koperasi dengan Lebih Terstruktur</h2>
          <p>Gunakan Gudang-KDKMP sebagai pendukung pengelolaan operasional koperasi secara digital.</p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center" }}>
            <Link href="/daftar" className="bd-btn bd-btn-terang bd-btn-besar">Ajukan Akses <ArrowRight size={18} /></Link>
            <Link href="/login" className="bd-btn bd-btn-terang bd-btn-besar">Masuk ke Gudang-KDKMP</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  const tautan = [MENU[0], MENU[1], MENU[2]];
  return (
    <footer className="bd-footer">
      <div className="bd-wadah bd-footer-grid">
        <div>
          <Logo />
          <p>Platform digital untuk mendukung pengelolaan operasional koperasi: kasir, persediaan, anggota, simpan pinjam, dan laporan.</p>
        </div>
        <nav aria-label="Navigasi footer">
          {tautan.map((t) => <a key={t.href} href={t.href}>{t.teks === "Tentang Aplikasi" ? "Tentang" : t.teks}</a>)}
          <Link href="/login">Login</Link>
          <Link href="/daftar">Ajukan Akses</Link>
        </nav>
      </div>
      <div className="bd-wadah bd-footer-bawah">
        &copy; <Tahun /> Gudang-KDKMP &mdash; Sistem Informasi Manajemen Koperasi.
      </div>
    </footer>
  );
}
