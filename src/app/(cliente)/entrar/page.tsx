import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/data";
import { getClientId } from "@/lib/session";
import { ClientLogin } from "@/components/ClientLogin";
import { PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Entrar" };

export default async function EntrarPage() {
  if (await getClientId()) redirect("/minha-conta");
  const s = await getSettings();
  return (
    <div>
      <PageTitle sub="Para ver, marcar ou cancelar seus horários.">Entrar</PageTitle>
      <ClientLogin whatsapp={s.whatsapp} />
    </div>
  );
}
