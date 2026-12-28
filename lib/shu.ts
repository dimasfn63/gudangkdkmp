// Komponen pembagian SHU dan usulan persentase awal (bisa diubah manajer saat menghitung).
export const BAGIAN_SHU = [
  { k: "cadangan", t: "Dana cadangan", awal: 40 },
  { k: "jasa_simpanan", t: "Jasa simpanan anggota", awal: 25 },
  { k: "jasa_usaha", t: "Jasa usaha (anggota peminjam)", awal: 20 },
  { k: "pengurus", t: "Pengurus dan pengawas", awal: 5 },
  { k: "pendidikan", t: "Dana pendidikan", awal: 5 },
  { k: "sosial", t: "Dana sosial", awal: 5 },
] as const;
