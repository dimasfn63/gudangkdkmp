import { createHash, randomBytes } from "crypto";

// Token undangan: acak 32 byte. Yang disimpan di database hanya hash-nya.
export function buatToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const MASA_BERLAKU_HARI = 7;
export const tanggalKedaluwarsa = () =>
  new Date(Date.now() + MASA_BERLAKU_HARI * 24 * 60 * 60 * 1000).toISOString();

// 08xx / +62xx / 62xx -> 62xx (hanya angka)
export function normalWa(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  return d;
}

export function hashIp(ip: string) {
  const garam = process.env.SUPABASE_SECRET_KEY ?? "gudang-kdkmp";
  return createHash("sha256").update(`${garam}|${ip}`).digest("hex").slice(0, 32);
}

export function tautanWa(wa: string | null, teks: string) {
  const nomor = wa ? normalWa(wa) : "";
  return `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}`;
}
