import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/session";
import { getSettings } from "@/lib/data";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { BrandSymbol } from "@/components/Brand";

export const metadata: Metadata = { title: "Entrar" };

export default async function AdminLogin() {
  if (await getAdmin()) redirect("/admin");
  const s = await getSettings();
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
      <BrandSymbol className="mb-5 h-14 w-auto self-start" title="" />
      <h1 className="text-[1.65rem] font-semibold leading-tight">Painel do estúdio</h1>
      <p className="mt-1 mb-6 text-muted">{s.studio_name}</p>
      <AdminLoginForm />
      <p className="mt-6 text-center text-sm text-muted">Esqueceu a senha? Peça ao Bruno para redefinir no Supabase.</p>
    </main>
  );
}
