import Link from "next/link";
import { getSettings } from "@/lib/data";
import { getClientId } from "@/lib/session";
import { fmtPhone, waLink } from "@/lib/format";

export default async function ClienteLayout({ children }: LayoutProps<"/">) {
  const [s, clientId] = await Promise.all([getSettings(), getClientId()]);
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Link href="/" className="font-bold tracking-tight">
            {s.studio_name}
          </Link>
          <Link href={clientId ? "/minha-conta" : "/entrar"} className="rounded-lg px-3 py-2 text-[0.95rem] font-semibold text-brand hover:bg-brand-soft">
            {clientId ? "Meus horários" : "Entrar"}
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-5 pb-10">{children}</main>
      <footer className="mx-auto w-full max-w-xl px-4 pb-8 text-center text-sm text-muted">
        {s.address ? <p>{s.address}</p> : null}
        {s.whatsapp ? (
          <p className="mt-1">
            Dúvidas?{" "}
            <a className="font-semibold text-brand underline-offset-2 hover:underline" href={waLink(s.whatsapp)} target="_blank" rel="noreferrer">
              WhatsApp {fmtPhone(s.whatsapp)}
            </a>
          </p>
        ) : null}
        <p className="mt-1">
          <Link href="/termo" className="underline-offset-2 hover:underline">
            Termo e privacidade
          </Link>
        </p>
      </footer>
    </>
  );
}
