import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/actions";

export function AkunBar({ email }: { email?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b bg-white px-4 py-3">
      <span className="font-bold text-[#C8102E]">SI-KDKMP</span>
      <div className="flex items-center gap-3">
        {email && <span className="text-sm text-slate-600">{email}</span>}
        <form action={logout}>
          <Button type="submit" variant="outline" size="sm">
            Keluar
          </Button>
        </form>
      </div>
    </div>
  );
}
