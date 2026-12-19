import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { anamneseHistory, clientAppointments, getClient, listConsents } from "@/lib/data";
import { audit, requireAdmin } from "@/lib/session";
import { healthAlerts, levelLabel } from "@/content/anamnese";
import { TERM_VERSION } from "@/content/termo";
import { brl, fmtPhone, waLink, firstName } from "@/lib/format";
import { fmtDateShort, fmtDateTime, fmtTime, nowMs, toDateISO } from "@/lib/time";
import { AnamneseView } from "@/components/AnamneseView";
import { AlertChips, Badge, btn, Card } from "@/components/ui";
import { DeleteClient, EditClient, ResetPin, ReviewForm, VisitNotes } from "@/components/AdminClient";

export const metadata: Metadata = { title: "Cliente" };

const statusLabel = { confirmado: "Agendado", concluido: "Atendida", faltou: "Faltou", cancelado: "Cancelado" } as const;

export default async function ClientePage({ params, searchParams }: PageProps<"/admin/clientes/[id]">) {
  const admin = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const c = await getClient(id);
  if (!c) notFound();
  const [history, appts, consents] = await Promise.all([anamneseHistory(id), clientAppointments(id), listConsents(id)]);
  await audit(`admin:${admin.email}`, "viu_ficha", id);

  const current = history[0] ?? null;
  const versionIdx = typeof sp.v === "string" ? Math.max(0, history.findIndex((h) => h.id === sp.v)) : 0;
  const shown = history[versionIdx] ?? null;
  const alerts = healthAlerts(current?.data);
  const hasConsent = consents.some((x) => x.term_version === TERM_VERSION);
  const now = nowMs();
  const upcoming = appts.filter((a) => a.status === "confirmado" && a.starts_at.getTime() > now).reverse();
  const past = appts.filter((a) => !upcoming.includes(a));
  const done = appts.filter((a) => a.status === "concluido").length;

  return (
    <div className="space-y-5">
      <Link href="/admin/clientes" className={`${btn.ghost} -ml-3`}>
        ← Clientes
      </Link>

      <Card>
        <h1 className="text-[1.65rem] font-semibold leading-tight">{c.name}</h1>
        <a href={waLink(c.phone, `Olá, ${firstName(c.name)}! `)} target="_blank" rel="noreferrer" className="mt-1 inline-block text-accent underline decoration-1 underline-offset-4">
          WhatsApp {fmtPhone(c.phone)}
        </a>
        <p className="mt-1 text-sm text-muted">
          Cliente desde {fmtDateShort(c.created_at)} · {done} {done === 1 ? "atendimento" : "atendimentos"}
          {!c.has_pin ? " · ainda sem senha" : ""}
        </p>
        {alerts.length ? (
          <div className="mt-3">
            <AlertChips alerts={alerts} />
          </div>
        ) : null}
        {c.admin_notes ? <p className="mt-3 whitespace-pre-wrap rounded-lg bg-bg p-3 text-[0.95rem]">{c.admin_notes}</p> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <EditClient id={c.id} name={c.name} phone={c.phone} notes={c.admin_notes} />
          <ResetPin id={c.id} phone={c.phone} name={c.name} />
        </div>
      </Card>

      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-[1.15rem] font-semibold leading-snug">Ficha de anamnese</h2>
          <Link href={`/admin/clientes/${c.id}/ficha`} className={btn.small}>
            {current ? "Atualizar ficha" : "Preencher ficha"}
          </Link>
        </div>
        <Card>
          {!shown ? (
            <p className="text-muted">Ainda sem ficha. Ela preenche no primeiro agendamento online, ou você preenche junto no atendimento.</p>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2 text-[0.95rem]">
                <Badge>{levelLabel[shown.level]}</Badge>
                {shown.status === "revisada" ? <Badge tone="ok">Revisada</Badge> : <Badge tone="warn">Aguardando revisão</Badge>}
                <span className="text-muted">
                  Enviada em {fmtDateTime(shown.created_at)} {shown.filled_by === "admin" ? "(preenchida no estúdio)" : "(pela cliente)"}
                </span>
              </div>
              {versionIdx > 0 ? (
                <p className="mb-4 rounded-lg bg-warn-soft p-3 text-[0.95rem]">
                  Você está vendo uma versão antiga.{" "}
                  <Link href={`/admin/clientes/${c.id}`} className="text-accent underline decoration-1 underline-offset-4">
                    Ver a atual
                  </Link>
                </p>
              ) : null}
              <AnamneseView data={shown.data} level={shown.level} />
              {shown.status === "revisada" && shown.reviewed_at ? (
                <div className="mt-4 rounded-lg bg-bg p-3 text-[0.95rem]">
                  <p className="text-muted">
                    Revisada em {fmtDateTime(shown.reviewed_at)} por {shown.reviewed_by}
                  </p>
                  {shown.review_notes ? <p className="mt-1 whitespace-pre-wrap font-medium">{shown.review_notes}</p> : null}
                </div>
              ) : versionIdx === 0 ? (
                <ReviewForm anamneseId={shown.id} />
              ) : null}
              {history.length > 1 ? (
                <details className="mt-4">
                  <summary className="cursor-pointer text-accent underline decoration-1 underline-offset-4">Versões anteriores ({history.length - 1})</summary>
                  <ul className="mt-2 space-y-1 text-[0.95rem]">
                    {history.map((h, i) => (
                      <li key={h.id}>
                        <Link href={i === 0 ? `/admin/clientes/${c.id}` : `/admin/clientes/${c.id}?v=${h.id}`} className={i === versionIdx ? "font-medium" : "text-brand"}>
                          {fmtDateTime(h.created_at)} {i === 0 ? "(atual)" : ""}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          )}
        </Card>
      </section>

      <section>
        <h2 className="mb-3 text-[1.15rem] font-semibold leading-snug">Atendimentos</h2>
        {appts.length === 0 ? (
          <Card>
            <p className="text-muted">Nenhum atendimento ainda.</p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {[...upcoming, ...past].map((a) => (
              <li key={a.id}>
                <Card className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/admin?d=${toDateISO(a.starts_at)}`} className="font-medium hover:text-accent">
                      {fmtDateShort(a.starts_at)} às {fmtTime(a.starts_at)} · {a.service_name}
                    </Link>
                    <Badge tone={a.status === "concluido" ? "ok" : a.status === "confirmado" ? "warn" : "neutral"}>{statusLabel[a.status]}</Badge>
                  </div>
                  <p className="text-sm text-muted">
                    {brl(a.price_cents)}
                    {a.status === "cancelado" ? ` · cancelado ${a.canceled_by === "cliente" ? "pela cliente" : "pelo estúdio"}${a.cancel_reason ? `: ${a.cancel_reason}` : ""}` : ""}
                  </p>
                  {a.status !== "cancelado" ? <VisitNotes id={a.id} notes={a.notes} /> : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-[1.15rem] font-semibold leading-snug">Termo e LGPD</h2>
        <Card className="space-y-2 text-[0.95rem]">
          {consents.length ? (
            <ul className="space-y-1">
              {consents.map((x, i) => (
                <li key={i}>
                  Aceitou a versão <strong>{x.term_version}</strong> em <strong>{fmtDateTime(x.accepted_at)}</strong>{" "}
                  {x.channel === "presencial" ? `(presencial, registrado por ${x.recorded_by})` : `(online${x.ip ? `, IP ${x.ip}` : ""})`}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Ainda não aceitou o termo.</p>
          )}
          {!hasConsent && consents.length ? <p className="text-warn">O termo mudou de versão. Ela aceita o novo no próximo agendamento.</p> : null}
          <div className="pt-3">
            <DeleteClient id={c.id} name={c.name} />
          </div>
        </Card>
      </section>
    </div>
  );
}
