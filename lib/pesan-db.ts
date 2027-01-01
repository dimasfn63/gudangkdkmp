// Menerjemahkan kode galat dari fungsi database menjadi kalimat untuk pengguna.
const PESAN: Record<string, string> = {
  TIDAK_BERHAK: "Anda tidak berhak melakukan tindakan ini.",
  SHIFT_BELUM_DIBUKA: "Buka shift kasir dulu (menu Shift kasir) sebelum bertransaksi tunai.",
  SHIFT_SUDAH_ADA: "Anda masih punya shift yang terbuka.",
  SHIFT_TIDAK_DITEMUKAN: "Shift tidak ditemukan.",
  SHIFT_SUDAH_DITUTUP: "Shift ini sudah ditutup.",
  UANG_TIDAK_VALID: "Jumlah uang tidak valid.",
  UANG_KURANG: "Uang yang dibayarkan kurang dari total.",
  DISKON_TIDAK_VALID: "Diskon tidak valid (melebihi nilai barang/total, atau persen lebih dari 100).",
  TARIF_TIDAK_VALID: "Tarif PPN tidak valid.",
  JUMLAH_TIDAK_VALID: "Jumlah barang tidak valid.",
  HARGA_TIDAK_VALID: "Harga tidak valid.",
  BARANG_TIDAK_DITEMUKAN: "Ada barang yang tidak ditemukan.",
  PELANGGAN_TIDAK_DITEMUKAN: "UMKM pelanggan tidak ditemukan.",
  PEMASOK_TIDAK_DITEMUKAN: "Pemasok tidak ditemukan.",
  KERANJANG_TIDAK_VALID: "Daftar barang tidak valid.",
  METODE_TIDAK_VALID: "Metode pembayaran tidak valid.",
  TRANSAKSI_TIDAK_DITEMUKAN: "Transaksi tidak ditemukan.",
  TRANSAKSI_DIBATALKAN: "Transaksi ini sudah dibatalkan.",
  PENERIMAAN_TIDAK_DITEMUKAN: "Penerimaan tidak ditemukan.",
  SUDAH_DIBATALKAN: "Dokumen ini sudah dibatalkan.",
  SUDAH_ADA_RETUR: "Transaksi ini sudah punya retur, jadi tidak bisa dibatalkan seluruhnya.",
  ALASAN_TIDAK_VALID: "Alasan minimal 3 karakter.",
  BARIS_TIDAK_DITEMUKAN: "Baris transaksi tidak ditemukan.",
  TANGGAL_TIDAK_VALID: "Tanggal tidak valid (tidak boleh di masa depan).",
  BARANG_GANDA: "Ada barang yang dimasukkan dua kali.",
  STOK_TIDAK_CUKUP: "Stok tidak cukup.",
  TERLALU_BANYAK: "Terlalu banyak pengajuan dari jaringan ini. Coba lagi beberapa saat lagi.",
  ANTRIAN_PENUH: "Antrean pengajuan sedang penuh. Silakan coba lagi nanti.",
  SUDAH_DIAJUKAN: "Email ini sudah punya pengajuan yang sedang menunggu persetujuan.",
  SUDAH_DIPROSES: "Data ini sudah diproses sebelumnya.",
  EMAIL_SUDAH_TERDAFTAR: "Email ini sudah terdaftar sebagai pengguna.",
  KOPERASI_SUDAH_ADA: "Koperasi dengan nama dan wilayah yang sama sudah terdaftar.",
  UNDANGAN_TIDAK_VALID: "Tautan undangan tidak valid, sudah dipakai, atau sudah kedaluwarsa.",
  DATA_TIDAK_VALID: "Data tidak valid. Periksa isian Anda.",
  DATA_TIDAK_DITEMUKAN: "Data tidak ditemukan.",
  ANGGOTA_TIDAK_DITEMUKAN: "Anggota tidak ditemukan.",
  ANGGOTA_NONAKTIF: "Anggota ini nonaktif.",
  MASIH_ADA_PINJAMAN: "Anggota masih punya pinjaman aktif, tidak bisa dinonaktifkan.",
  TARIK_HANYA_SUKARELA: "Hanya simpanan sukarela yang bisa ditarik.",
  SALDO_TIDAK_CUKUP: "Saldo simpanan tidak cukup.",
  JASA_TIDAK_VALID: "Jasa pinjaman harus antara 0 dan 10 persen per bulan.",
  TENOR_TIDAK_VALID: "Lama pinjaman harus 1 sampai 60 bulan.",
  PINJAMAN_TIDAK_DITEMUKAN: "Pinjaman tidak ditemukan.",
  PINJAMAN_TIDAK_AKTIF: "Pinjaman ini sudah lunas atau dibatalkan.",
  MELEBIHI_SISA_PINJAMAN: "Angsuran melebihi sisa pinjaman.",
  ADA_ANGSURAN: "Pinjaman sudah punya angsuran. Batalkan angsurannya dulu.",
  PERSENTASE_TIDAK_100: "Jumlah semua persentase harus tepat 100.",
  SHU_SUDAH_ADA: "SHU tahun buku ini sudah dihitung. Batalkan dulu bila ingin menghitung ulang.",
  TAHUN_TIDAK_VALID: "Tahun buku tidak valid.",
  STATUS_TIDAK_VALID: "Status setoran tidak bisa diubah seperti itu.",
  KAS_TIDAK_CUKUP: "Uang di laci tidak cukup untuk kas keluar sebesar itu.",
  JENIS_KAS_TIDAK_VALID: "Jenis kas tidak valid.",
  RETUR_TIDAK_DITEMUKAN: "Retur tidak ditemukan.",
  SURAT_BUKAN_DRAF: "Surat yang sudah final atau diarsipkan tidak bisa diubah. Kembalikan ke draf dulu.",
  KEDALUWARSA_TIDAK_VALID: "Tanggal kedaluwarsa tidak valid (tidak boleh sebelum tanggal terima, maksimal 10 tahun).",
};

const DENGAN_NAMA: Record<string, (n: string) => string> = {
  BARANG_NONAKTIF: (n) => `Barang "${n}" sudah nonaktif.`,
  JUMLAH_RETUR_LEBIH: (n) => `Jumlah retur "${n}" melebihi yang masih bisa diretur.`,
};

export function pesanDb(message?: string, code?: string): string {
  const m = message ?? "";
  for (const kunci of Object.keys(DENGAN_NAMA)) {
    const i = m.indexOf(`${kunci}:`);
    if (i >= 0) {
      const nama = m.slice(i + kunci.length + 1).split("\n")[0].trim();
      return DENGAN_NAMA[kunci](nama);
    }
  }
  if (m.includes("BARANG_NONAKTIF")) return "Ada barang yang nonaktif.";
  for (const kunci of Object.keys(PESAN)) {
    if (m.includes(kunci)) return PESAN[kunci];
  }
  if (code === "42501") return "Anda tidak berhak melakukan tindakan ini.";
  if (code === "23505") return "Data yang sama sudah ada.";
  return `Gagal menyimpan. (kode: ${code ?? "?"})`;
}
