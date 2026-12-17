import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clientAppointments, getClient, getSettings, latestAnamnese, listConsents } from "@/lib/data";
import { getClientId } from "@/lib/session";
import { logoutClient } from "@/app/actions/cliente";
import { CancelMine } from "@/components/ClientActions";
import { Badge, btn, Card } from "@/components/ui";
import { brl, firstName, waLink } from "@/lib/format";
import { fmtDateLong, fmtDateShort, fmtDateTime, fmtTime, nowMs } from "@/lib/time";

export const metadata: Metadata = { title: "Meus horários" };

const statusLabel = { confirmado: "Confirmado", concluido: "Realizado", faltou: "Não compareceu", cancelado: "Cancelado" } as const;

export default async function MinhaConta() {
  const id = await getClientId();
  if (!id) redirect("/entrar");
  const [c, appts, an, consents, s] = await Promise.all([getClient(id), clientAppointments(id), latestAnamnese(id), listConsents(id), getSettings()]);
  if (!c) redirect("/entrar");
  const now = nowMs();
  const next = appts.filter((a) => a.status === "confirmado" && a.ends_at.getTime() > now).reverse();
  const past = appts.filter((a) => !next.includes(a)).slice(0, 20);
  const limitMs = s.cancel_limit_hours * 3600_000;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-[2.3rem] leading-[1.05]">Olá, {firstName(c.name)}</h1>
        <Link href="/agendar" className={`${btn.primary} mt-4 w-full`}>
          Marcar novo horário
        </Link>
      </div>

      <section>
        <h2 className="mb-3 font-serif text-[1.6rem] leading-tight">Próximos horários</h2>
        {next.length === 0 ? (
          <Card>
            <p className="text-muted">Você não tem horário marcado.</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {next.map((a) => {
              const canCancel = a.starts_at.getTime() - now >= limitMs;
              return (
                <li key={a.id}>
                  <Card className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-medium first-letter:uppercase">{fmtDateLong(a.starts_at)}</p>
                      <p className="text-lg">
                        às <strong>{fmtTime(a.starts_at)}</strong> · {a.service_name}
                      </p>
                      <p className="text-sm text-muted">{brl(a.price_cents)}</p>
                    </div>
                    {canCancel ? (
                      <CancelMine id={a.id} label={`${a.service_name} de ${fmtDateShort(a.starts_at)} às ${fmtTime(a.starts_at)}`} />
                    ) : (
                      <a className={btn.small} href={waLink(s.whatsapp, `Olá! Preciso falar sobre meu horário de ${fmtDateShort(a.starts_at)} às ${fmtTime(a.starts_at)}.`)} target="_blank" rel="noreferrer">
                        Remarcar pelo WhatsApp
                      </a>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-sm text-muted">Cancelamento pelo app até {s.cancel_limit_hours}h antes do horário.</p>
      </section>

      <section>
        <h2 className="mb-3 font-serif text-[1.6rem] leading-tight">Minha ficha de saúde</h2>
        <Card>
          {an ? (
            <>
              <p>
                Última atualização em <strong>{fmtDateShort(an.created_at)}</strong>{" "}
                {an.status === "revisada" ? <Badge tone="ok">Revisada pela profissional</Badge> : <Badge tone="warn">Aguardando revisão</Badge>}
              </p>
              <p className="mt-2 text-[0.95rem] text-muted">Mudou algo na sua saúde ou começou um remédio novo? Atualize a ficha.</p>
            </>
          ) : (
            <p className="text-muted">Você ainda não preencheu a ficha.</p>
          )}
          <Link href="/minha-conta/ficha" className={`${btn.secondary} mt-4 w-full`}>
            {an ? "Ver e atualizar ficha" : "Preencher ficha"}
          </Link>
        </Card>
      </section>

      {past.length ? (
        <section>
          <h2 className="mb-3 font-serif text-[1.6rem] leading-tight">Histórico</h2>
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
            {past.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">{a.service_name}</p>
                  <p className="text-sm text-muted">
                    {fmtDateShort(a.starts_at)} às {fmtTime(a.starts_at)}
                  </p>
                </div>
                <Badge tone={a.status === "cancelado" || a.status === "faltou" ? "neutral" : "ok"}>{statusLabel[a.status]}</Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-2 text-[0.95rem] text-muted">
        <h2 className="font-serif text-[1.6rem] leading-tight text-ink">Privacidade</h2>
        {consents[0] ? (
          <p>
            Você aceitou o <Link href="/termo" className="text-accent underline decoration-1 underline-offset-4">termo</Link> (versão {consents[0].term_version}) em{" "}
            {fmtDateTime(consents[0].accepted_at)}.
          </p>
        ) : null}
        <p>
          Para pedir cópia, correção ou exclusão dos seus dados,{" "}
          <a className="text-accent underline decoration-1 underline-offset-4" href={waLink(s.whatsapp, "Olá! Quero fazer um pedido sobre meus dados (LGPD).")} target="_blank" rel="noreferrer">
            fale com o estúdio
          </a>
          .
        </p>
        <form action={logoutClient}>
          <button className={`${btn.secondary} mt-3 w-full`}>Sair</button>
        </form>
      </section>
    </div>
  );
}
