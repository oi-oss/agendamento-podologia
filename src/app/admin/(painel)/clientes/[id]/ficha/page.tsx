import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getClient, hasCurrentConsent, latestAnamnese } from "@/lib/data";
import { AdminAnamneseForm } from "@/components/AdminClient";
import { btn, PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Ficha" };

export default async function AdminFicha({ params }: PageProps<"/admin/clientes/[id]/ficha">) {
  const { id } = await params;
  const c = await getClient(id);
  if (!c) notFound();
  const [an, consent] = await Promise.all([latestAnamnese(id), hasCurrentConsent(id)]);
  return (
    <div>
      <Link href={`/admin/clientes/${id}`} className={`${btn.ghost} -ml-3 mb-2`}>
        ← {c.name}
      </Link>
      <PageTitle sub="Salvar cria uma versão nova. As anteriores ficam no histórico.">Ficha de {c.name}</PageTitle>
      <AdminAnamneseForm clientId={id} initial={an?.data ?? null} needsConsent={!consent} level={an?.level ?? "podologia"} />
    </div>
  );
}
