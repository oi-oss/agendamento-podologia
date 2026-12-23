import Link from "next/link";
import { getSettings } from "@/lib/data";
import { getClientId } from "@/lib/session";
import { fmtPhone, waLink } from "@/lib/format";
import { BrandSymbol, Wordmark } from "@/components/Brand";
import { MostrarInstalar } from "@/components/InstalarApp";

export default async function ClienteLayout({ children }: LayoutProps<"/">) {
  const [s, clientId] = await Promise.all([getSettings(), getClientId()]);
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-xl items-center justify-between gap-3 px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={`${s.studio_name}, início`}>
            <BrandSymbol className="h-9 w-auto shrink-0" title="" />
            <Wordmark className="h-[15px] w-auto sm:h-[17px]" />
          </Link>
          <Link href={clientId ? "/minha-conta" : "/entrar"} className="-mr-2 shrink-0 whitespace-nowrap rounded-[10px] px-2 py-2 text-[0.95rem] font-medium text-accent hover:bg-ink/5">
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
            <a className="font-medium text-accent hover:opacity-70" href={waLink(s.whatsapp)} target="_blank" rel="noreferrer">
              WhatsApp {fmtPhone(s.whatsapp)}
            </a>
          </p>
        ) : null}
        <p className="mt-1">
          <Link href="/termo" className="underline-offset-2 hover:underline">
            Termo e privacidade
          </Link>
        </p>
        <MostrarInstalar />
      </footer>
    </>
  );
}
