import { LoginForm } from "./login-form";

export const metadata = { title: "Masuk | Gudang KDKMP" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F5F8] p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-[#C8102E]">Gudang KDKMP</h1>
        <p className="mt-1 text-sm text-slate-600">
          Masuk ke akun koperasi Anda
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
        <p className="mt-4 text-center text-xs text-slate-500">
          Akun dibuat oleh admin aplikasi. Hubungi admin jika Anda belum
          memilikinya.
        </p>
      </div>
    </main>
  );
}
