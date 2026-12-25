import Link from "next/link";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/actions";

export function AkunBar({ email }: { email?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-3">
      <span className="font-bold text-[#C8102E]">Gudang KDKMP</span>
      <div className="flex flex-wrap items-center gap-3">
        {email && <span className="text-sm text-slate-600">{email}</span>}
        <Link
          href="/akun/ganti-sandi"
          className="text-sm text-[#C8102E] hover:underline"
        >
          Ganti kata sandi
        </Link>
        <form action={logout}>
          <Button type="submit" variant="outline" size="sm">
            Keluar
          </Button>
        </form>
      </div>
    </div>
  );
}
