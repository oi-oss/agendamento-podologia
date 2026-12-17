import type { Metadata } from "next";
import Link from "next/link";
import { searchClients } from "@/lib/data";
import { fmtPhone } from "@/lib/format";
import { fmtDateShort } from "@/lib/time";
import { Badge, btn, input, PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientesPage({ searchParams }: PageProps<"/admin/clientes">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const pendentes = sp.f === "pendentes";
  const all = await searchClients(q);
  const rows = pendentes ? all.filter((r) => r.pending) : [...all];
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <PageTitle>Clientes</PageTitle>
        <Link href="/admin/clientes/novo" className={btn.small}>
          + Nova
        </Link>
      </div>
      <form className="flex gap-2" action="/admin/clientes" role="search">
        <input name="q" defaultValue={q} className={input} placeholder="Buscar por nome ou WhatsApp" aria-label="Buscar cliente" type="search" />
        <button className={btn.secondary}>Buscar</button>
      </form>
      <div className="mt-3 flex gap-2 text-[0.95rem]">
        <Link href="/admin/clientes" className={`rounded-full border px-3 py-1 font-semibold ${!pendentes ? "border-brand bg-brand-soft text-brand-dark" : "border-line"}`}>
          Todas
        </Link>
        <Link href="/admin/clientes?f=pendentes" className={`rounded-full border px-3 py-1 font-semibold ${pendentes ? "border-brand bg-brand-soft text-brand-dark" : "border-line"}`}>
          Fichas para revisar
        </Link>
      </div>
      <p className="mt-4 mb-2 text-sm text-muted">
        {rows.length} {rows.length === 1 ? "cliente" : "clientes"}
        {rows.length === 100 ? " (mostrando as primeiras 100, refine a busca)" : ""}
      </p>
      {rows.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/clientes/${c.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-brand-soft/40">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{c.name}</p>
                  <p className="text-sm text-muted">
                    {fmtPhone(c.phone)}
                    {c.next_visit ? ` · próximo ${fmtDateShort(c.next_visit)}` : c.last_visit ? ` · última visita ${fmtDateShort(c.last_visit)}` : ""}
                  </p>
                </div>
                {c.pending ? <Badge tone="warn">Revisar ficha</Badge> : null}
                <span aria-hidden className="text-muted">›</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[var(--radius-card)] border border-line bg-surface p-5 text-center text-muted">Nenhuma cliente encontrada.</p>
      )}
    </div>
  );
}
