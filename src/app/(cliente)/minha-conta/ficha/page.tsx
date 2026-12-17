import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hasCurrentConsent, latestAnamnese } from "@/lib/data";
import { getClientId } from "@/lib/session";
import { MyAnamneseForm } from "@/components/ClientActions";
import { btn, PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Minha ficha" };

export default async function FichaPage() {
  const id = await getClientId();
  if (!id) redirect("/entrar");
  if (!(await hasCurrentConsent(id)))
    return (
      <div>
        <PageTitle sub="Antes de preencher a ficha, é preciso aceitar o termo de consentimento.">Minha ficha</PageTitle>
        <Link href="/agendar" className={`${btn.primary} w-full`}>
          Ler e aceitar o termo
        </Link>
      </div>
    );
  const an = await latestAnamnese(id);
  return (
    <div>
      <Link href="/minha-conta" className={`${btn.ghost} -ml-3 mb-2`}>
        ← Voltar
      </Link>
      <PageTitle sub="Suas respostas ficam guardadas com criptografia e só a profissional do estúdio vê.">Minha ficha de saúde</PageTitle>
      <MyAnamneseForm initial={an?.data ?? null} level={an?.level ?? "manicure"} />
    </div>
  );
}
