import type { Metadata } from "next";
import Link from "next/link";
import { clientsToCallBack, monthSummary, PAYMENT_LABEL } from "@/lib/data";
import { brl, firstName, fmtPhone, waLink } from "@/lib/format";
import { fmtDateShort, todayISO } from "@/lib/time";
import { appUrl } from "@/lib/url";
import { Card, Chevron, PageTitle, textAction } from "@/components/ui";

export const metadata: Metadata = { title: "Resumo" };

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const shift = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export default async function ResumoPage({ searchParams }: PageProps<"/admin/resumo">) {
  const sp = await searchParams;
  const current = todayISO().slice(0, 7);
  const ym = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : current;
  const [sum, callBack, url] = await Promise.all([monthSummary(`${ym}-01`), clientsToCallBack(), appUrl()]);
  const [y, m] = ym.split("-").map(Number);
  const total = sum.done + sum.noShow;
  const noShowRate = total ? Math.round((sum.noShow / total) * 100) : 0;
  const ticket = sum.done ? Math.round(sum.revenue / sum.done) : 0;

  return (
    <div className="space-y-6">
      <PageTitle>Resumo</PageTitle>
      <div className="flex items-center justify-between gap-2">
        <Link href={`/admin/resumo?m=${shift(ym, -1)}`} className="flex h-11 w-11 items-center justify-center rounded-[10px] hover:bg-ink/5" aria-label="Mês anterior">
          <Chevron dir="left" />
        </Link>
        <div className="text-center">
          <p className="text-lg font-semibold first-letter:uppercase">
            {MONTHS[m - 1]} de {y}
          </p>
          {ym !== current ? (
            <Link href="/admin/resumo" className="text-sm font-medium text-accent hover:opacity-70">
              Voltar para este mês
            </Link>
          ) : (
            <p className="text-sm text-muted">Só atendimentos marcados como atendida</p>
          )}
        </div>
        <Link href={`/admin/resumo?m=${shift(ym, 1)}`} className="flex h-11 w-11 items-center justify-center rounded-[10px] hover:bg-ink/5" aria-label="Próximo mês">
          <Chevron />
        </Link>
      </div>

      <Card>
        <p className="text-sm text-muted">Faturamento</p>
        <p className="mt-0.5 text-[2rem] font-semibold leading-tight tabular-nums">{brl(sum.revenue)}</p>
        <p className="mt-1 text-[0.95rem] text-muted">
          {sum.done} {sum.done === 1 ? "atendimento" : "atendimentos"}
          {ticket ? ` · média de ${brl(ticket)}` : ""}
        </p>
        <dl className="mt-4 divide-y divide-line border-t border-line">
          {[
            ["Clientes novas", String(sum.newClients)],
            ["Faltas", total ? `${sum.noShow} (${noShowRate}%)` : "0"],
            ["Cancelamentos", `${sum.canceledClient + sum.canceledAdmin}${sum.canceledClient ? ` (${sum.canceledClient} pela cliente)` : ""}`],
          ].map(([l, v]) => (
            <div key={l} className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-muted">{l}</dt>
              <dd className="font-medium tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {sum.byMethod.length ? (
        <section>
          <h2 className="mb-3 text-[1.15rem] font-semibold">Como pagaram</h2>
          <Card>
            <ul className="space-y-3">
              {sum.byMethod.map((b) => (
                <li key={b.method ?? "x"}>
                  <div className="flex justify-between gap-3 text-[0.95rem]">
                    <span>
                      {b.method ? PAYMENT_LABEL[b.method] : "Não registrado"} <span className="text-muted">· {b.n}</span>
                    </span>
                    <span className="font-medium">{brl(b.cents)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-line">
                    <div className="h-1.5 rounded-full bg-pervinca" style={{ width: `${Math.max(3, (b.cents / (sum.revenue || 1)) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      {sum.topServices.length ? (
        <section>
          <h2 className="mb-3 text-[1.15rem] font-semibold">Serviços mais feitos</h2>
          <Card>
            <ol className="divide-y divide-line">
              {sum.topServices.map((t) => (
                <li key={t.name} className="flex justify-between py-2 text-[0.95rem]">
                  <span>{t.name}</span>
                  <span className="text-muted">{t.n}</span>
                </li>
              ))}
            </ol>
          </Card>
        </section>
      ) : null}

      <section>
        <h2 className="text-[1.15rem] font-semibold">Chamar de volta</h2>
        <p className="mb-3 text-sm text-muted">Sem horário marcado: passou do retorno sugerido do serviço, ou não vem há mais de 60 dias.</p>
        {callBack.length === 0 ? (
          <Card>
            <p className="text-center text-muted">Ninguém para chamar agora.</p>
          </Card>
        ) : (
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {callBack.map((c) => {
                const msg =
                  c.reason === "retorno"
                    ? `oi, ${firstName(c.name)}! já está na hora do retorno do seu ${c.last_service.toLowerCase()}. quer marcar? é rapidinho pelo app: ${url}/agendar`
                    : `oi, ${firstName(c.name)}! faz tempo que você não vem, tô com saudade. quer marcar um horário? ${url}/agendar`;
                return (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <Link href={`/admin/clientes/${c.id}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-sm text-muted">
                        {c.reason === "retorno" ? "Retorno" : "Sumida"} · {c.last_service}, {fmtDateShort(c.last_visit)} · {fmtPhone(c.phone)}
                      </p>
                    </div>
                    <a href={waLink(c.phone, msg)} target="_blank" rel="noreferrer" className={`${textAction} shrink-0 text-accent`}>
                      Chamar
                    </a>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>
    </div>
  );
}
