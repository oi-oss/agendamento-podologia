import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { TermText } from "@/components/TermText";
import { PageTitle } from "@/components/ui";
import { TERM_VERSION, termVars } from "@/content/termo";

export const metadata: Metadata = { title: "Termo e privacidade" };

export default async function TermoPage() {
  const s = await getSettings();
  return (
    <div>
      <PageTitle sub={`Versão ${TERM_VERSION}`}>Termo de consentimento e privacidade</PageTitle>
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <TermText {...termVars(s)} />
      </div>
    </div>
  );
}
