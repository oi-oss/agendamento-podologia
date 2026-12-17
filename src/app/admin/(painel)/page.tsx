import type { Metadata } from "next";
import Link from "next/link";
import { adminDay, listServices, listWorkingHours } from "@/lib/data";
import { addDays, fmtDayISO, fmtTime, isDateISO, todayISO, weekdayOf } from "@/lib/time";
import { brl, fmtPhone, waLink, firstName } from "@/lib/format";
import { AlertChips, Badge, Card } from "@/components/ui";
import { AppointmentActions, DayTools, RemoveBlock } from "@/components/AdminAgenda";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const today = todayISO();
  const date = isDateISO(sp.d) ? sp.d : today;
  const [{ items, blocks }, services, hours] = await Promise.all([adminDay(date), listServices(false), listWorkingHours()]);
  const dayHours = hours.filter((h) => h.weekday === weekdayOf(date));
  const active = items.filter((i) => i.status !== "cancelado");

  type Row = { kind: "appt"; at: Date; item: (typeof items)[number] } | { kind: "block"; at: Date; block: (typeof blocks)[number] };
  const rows: Row[] = [
    ...items.map((item) => ({ kind: "appt" as const, at: item.starts_at, item })),
    ...blocks.map((block) => ({ kind: "block" as const, at: block.starts_at, block })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <Link href={`/admin?d=${addDays(date, -1)}`} className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface text-xl" aria-label="Dia anterior">
            ‹
          </Link>
          <div className="text-center">
            <h1 className="text-xl font-bold capitalize leading-tight">{date === today ? "Hoje" : fmtDayISO(date).split(",")[0]}</h1>
            <p className="text-[0.95rem] text-muted">{fmtDayISO(date).split(", ")[1] ?? fmtDayISO(date)}</p>
          </div>
          <Link href={`/admin?d=${addDays(date, 1)}`} className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface text-xl" aria-label="Próximo dia">
            ›
          </Link>
        </div>
        <form className="mt-3 flex items-center justify-center gap-2" action="/admin">
          <input type="date" name="d" defaultValue={date} className="min-h-10 rounded-lg border border-line bg-surface px-3 text-[0.95rem]" aria-label="Ir para a data" />
          <button className="min-h-10 rounded-lg border border-line bg-surface px-3 text-[0.95rem] font-semibold">Ir</button>
          {date !== today ? (
            <Link href="/admin" className="min-h-10 rounded-lg px-3 py-2 text-[0.95rem] font-semibold text-brand">
              Hoje
            </Link>
          ) : null}
        </form>
        <p className="mt-3 text-center text-[0.95rem] text-muted">
          {dayHours.length
            ? `Atendimento ${dayHours.map((h) => `${h.start_time}–${h.end_time}`).join(" e ")} · ${active.length} ${active.length === 1 ? "cliente" : "clientes"}`
            : `Dia sem atendimento padrão · ${active.length} ${active.length === 1 ? "cliente" : "clientes"}`}
        </p>
      </div>

      <DayTools date={date} services={services.filter((s) => s.active).map(({ id, name, duration_min }) => ({ id, name, duration_min }))} />

      {rows.length === 0 ? (
        <Card>
          <p className="text-center text-muted">Nenhum agendamento neste dia.</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) =>
            r.kind === "block" ? (
              <li key={`b-${r.block.id}`}>
                <div className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-dashed border-muted/40 bg-[repeating-linear-gradient(135deg,transparent,transparent_8px,rgba(0,0,0,.025)_8px,rgba(0,0,0,.025)_16px)] p-4">
                  <div>
                    <p className="font-bold">
                      {fmtTime(r.block.starts_at)}–{fmtTime(r.block.ends_at)} · Bloqueado
                    </p>
                    {r.block.reason ? <p className="text-[0.95rem] text-muted">{r.block.reason}</p> : null}
                  </div>
                  <RemoveBlock id={r.block.id} />
                </div>
              </li>
            ) : (
              <li key={r.item.id}>
                <Card className={r.item.status === "cancelado" ? "opacity-60" : r.item.alerts.length ? "border-l-4 border-l-alert" : ""}>
                  <div className="flex gap-4">
                    <div className="w-14 shrink-0">
                      <p className={`text-lg font-bold leading-tight ${r.item.status === "cancelado" ? "line-through" : ""}`}>{fmtTime(r.item.starts_at)}</p>
                      <p className="text-sm text-muted">{fmtTime(r.item.ends_at)}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={`/admin/clientes/${r.item.client_id}`} className="text-lg font-bold leading-snug hover:text-brand">
                          {r.item.client_name}
                        </Link>
                        {r.item.status === "cancelado" ? <Badge>Cancelado{r.item.canceled_by === "cliente" ? " pela cliente" : ""}</Badge> : null}
                        {r.item.status === "concluido" ? <Badge tone="ok">Atendida</Badge> : null}
                        {r.item.status === "faltou" ? <Badge>Faltou</Badge> : null}
                      </div>
                      <p className="text-[0.95rem] text-muted">
                        {r.item.service_name} · {brl(r.item.price_cents)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {r.item.first_visit ? <Badge tone="ok">Primeira vez</Badge> : null}
                        {r.item.anamnese_status === "pendente" ? <Badge tone="warn">Ficha para revisar</Badge> : null}
                        {r.item.anamnese_status === "sem_ficha" ? <Badge tone="warn">Sem ficha</Badge> : null}
                      </div>
                      {r.item.alerts.length ? (
                        <div className="mt-2">
                          <AlertChips alerts={r.item.alerts} />
                        </div>
                      ) : null}
                      {r.item.status !== "cancelado" ? (
                        <a
                          href={waLink(r.item.client_phone, `Olá, ${firstName(r.item.client_name)}! `)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-block text-[0.95rem] font-semibold text-brand"
                        >
                          WhatsApp {fmtPhone(r.item.client_phone)}
                        </a>
                      ) : r.item.cancel_reason ? (
                        <p className="mt-1 text-sm text-muted">Motivo: {r.item.cancel_reason}</p>
                      ) : null}
                    </div>
                  </div>
                  <AppointmentActions id={r.item.id} status={r.item.status} name={r.item.client_name} />
                </Card>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
