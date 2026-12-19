import type { Metadata } from "next";
import Link from "next/link";
import { adminDay, getSettings, listServices, listWorkingHours, PAYMENT_LABEL, remindersFor, waitlistFor } from "@/lib/data";
import { addDays, fmtDayISO, fmtTime, isDateISO, minutesOf, toDateISO, todayISO, weekdayOf, zonedToUtc } from "@/lib/time";
import { brl, fmtPhone, waLink, firstName } from "@/lib/format";
import { Badge, Card, HealthAlerts, WarnIcon } from "@/components/ui";
import { AppointmentActions, DayTools, RemoveBlock } from "@/components/AdminAgenda";
import { SendReminder, WaitActions } from "@/components/AdminRoutine";
import { appUrl } from "@/lib/url";

export const metadata: Metadata = { title: "Agenda" };

type View = "dia" | "semana" | "mes";

export default async function AgendaPage({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const today = todayISO();
  const date = isDateISO(sp.d) ? sp.d : today;
  const view: View = sp.v === "semana" || sp.v === "mes" ? sp.v : "dia";
  return (
    <div className="space-y-5">
      <ViewSwitch view={view} date={date} />
      {view === "semana" ? <WeekView date={date} today={today} /> : view === "mes" ? <MonthView date={date} today={today} /> : <DayView date={date} today={today} />}
    </div>
  );
}

function ViewSwitch({ view, date }: { view: View; date: string }) {
  const opts: [View, string][] = [
    ["dia", "Dia"],
    ["semana", "Semana"],
    ["mes", "Mês"],
  ];
  return (
    <nav aria-label="Visualização" className="grid grid-cols-3 rounded-full border border-line bg-surface p-1">
      {opts.map(([v, l]) => (
        <Link
          key={v}
          href={`/admin?v=${v}&d=${date}`}
          aria-current={view === v ? "page" : undefined}
          className={`rounded-full py-2 text-center text-[0.95rem] ${view === v ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
        >
          {l}
        </Link>
      ))}
    </nav>
  );
}

const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mondayOf = (d: string) => addDays(d, -((weekdayOf(d) + 6) % 7));
const dayNum = (d: string) => Number(d.slice(8, 10));

function Nav({ prev, next, title, sub, todayHref }: { prev: string; next: string; title: string; sub?: string; todayHref?: string }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <Link href={prev} className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-xl" aria-label="Anterior">
          ‹
        </Link>
        <div className="text-center">
          <h1 className="text-[1.4rem] font-semibold leading-tight first-letter:uppercase">{title}</h1>
          {sub ? <p className="mt-1 text-[0.95rem] text-muted">{sub}</p> : null}
        </div>
        <Link href={next} className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-xl" aria-label="Próximo">
          ›
        </Link>
      </div>
      {todayHref ? (
        <p className="mt-2 text-center">
          <Link href={todayHref} className="text-[0.95rem] text-muted underline underline-offset-4">
            Voltar para hoje
          </Link>
        </p>
      ) : null}
    </div>
  );
}

async function WeekView({ date, today }: { date: string; today: string }) {
  const start = mondayOf(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const [{ items, blocks }, hours] = await Promise.all([adminDay(start, days[6]), listWorkingHours()]);
  const active = items.filter((i) => i.status !== "cancelado");
  // faixa de horas: do primeiro início ao último fim do horário de atendimento (ou dos horários marcados)
  const mins = [
    ...hours.flatMap((h) => [minutesOf(h.start_time), minutesOf(h.end_time)]),
    ...active.flatMap((a) => [minutesOf(fmtTime(a.starts_at)), minutesOf(fmtTime(a.ends_at))]),
  ];
  const from = Math.floor((mins.length ? Math.min(...mins) : 480) / 60) * 60;
  const to = Math.ceil((mins.length ? Math.max(...mins) : 1080) / 60) * 60;
  const span = Math.max(60, to - from);
  const hourH = 52;
  const pos = (s: Date, e: Date) => {
    const a = Math.max(from, minutesOf(fmtTime(s)));
    const b = Math.min(to, minutesOf(fmtTime(e)) || 1440);
    return { top: `${((a - from) / span) * 100}%`, height: `${(Math.max(15, b - a) / span) * 100}%` };
  };
  const end = days[6];
  const title = start.slice(5, 7) === end.slice(5, 7) ? `${dayNum(start)} a ${dayNum(end)} de ${MONTHS[Number(end.slice(5, 7)) - 1]}` : `${dayNum(start)}/${start.slice(5, 7)} a ${dayNum(end)}/${end.slice(5, 7)}`;
  const inWeek = today >= start && today <= end;
  return (
    <div className="space-y-4">
      <Nav
        prev={`/admin?v=semana&d=${addDays(start, -7)}`}
        next={`/admin?v=semana&d=${addDays(start, 7)}`}
        title={title}
        sub={`${active.length} ${active.length === 1 ? "atendimento" : "atendimentos"}`}
        todayHref={inWeek ? undefined : `/admin?v=semana&d=${today}`}
      />
      <div className="-mx-4 overflow-x-auto px-4">
        <div className="min-w-[620px] rounded-xl border border-line bg-surface">
          <div className="grid grid-cols-[44px_repeat(7,minmax(0,1fr))] border-b border-line">
            <div />
            {days.map((d) => (
              <Link
                key={d}
                href={`/admin?d=${d}`}
                className={`border-l border-line py-2 text-center ${d === today ? "bg-ink text-white" : ""}`}
              >
                <span className="block text-[0.7rem] uppercase tracking-wide opacity-70">{WD[weekdayOf(d)]}</span>
                <span className="text-lg font-semibold leading-none">{dayNum(d)}</span>
              </Link>
            ))}
          </div>
          <div className="grid grid-cols-[44px_repeat(7,minmax(0,1fr))]" style={{ height: (span / 60) * hourH }}>
            <div className="relative">
              {Array.from({ length: span / 60 }, (_, i) => (
                <span key={i} className={`absolute right-1.5 text-[0.7rem] text-muted ${i === 0 ? "translate-y-0.5" : "-translate-y-1/2"}`} style={{ top: `${((i * 60) / span) * 100}%` }}>
                  {`${String((from + i * 60) / 60).padStart(2, "0")}h`}
                </span>
              ))}
            </div>
            {days.map((d) => {
              const open = hours.filter((h) => h.weekday === weekdayOf(d));
              return (
                <div
                  key={d}
                  className="relative border-l border-line"
                  style={{
                    backgroundImage: `repeating-linear-gradient(to bottom, var(--color-line) 0 1px, transparent 1px ${hourH}px)`,
                  }}
                >
                  {/* fora do horário de atendimento fica levemente apagado */}
                  {open.length === 0 ? <div className="absolute inset-0 bg-bg/70" /> : null}
                  {blocks
                    .filter((b) => toDateISO(b.starts_at) === d || (b.starts_at < zonedToUtc(addDays(d, 1), "00:00") && b.ends_at > zonedToUtc(d, "00:00")))
                    .map((b) => (
                      <div
                        key={b.id}
                        className="absolute inset-x-0.5 overflow-hidden rounded-md border border-dashed border-muted/40 bg-[repeating-linear-gradient(135deg,transparent_0_5px,rgba(0,0,0,.04)_5px_10px)] p-1 text-[0.68rem] text-muted"
                        style={pos(toDateISO(b.starts_at) === d ? b.starts_at : zonedToUtc(d, "00:00"), toDateISO(b.ends_at) === d ? b.ends_at : zonedToUtc(d, "23:59"))}
                        title={b.reason || "Bloqueado"}
                      >
                        Bloq.
                      </div>
                    ))}
                  {active
                    .filter((a) => toDateISO(a.starts_at) === d)
                    .map((a) => (
                      <Link
                        key={a.id}
                        href={`/admin?d=${d}`}
                        className={`absolute inset-x-0.5 overflow-hidden rounded-md border px-1 py-0.5 text-[0.7rem] leading-tight ${
                          a.status === "concluido" ? "border-line bg-bg text-muted" : "border-ink/15 bg-brand-soft text-ink"
                        }`}
                        style={pos(a.starts_at, a.ends_at)}
                        title={`${fmtTime(a.starts_at)} ${a.client_name} · ${a.service_name}${a.alerts.length ? ` · atenção: ${a.alerts.map((x) => x.label).join(", ")}` : ""}`}
                      >
                        <span className="flex items-center gap-0.5 font-medium">
                          {fmtTime(a.starts_at)}
                          {a.alerts.length ? <WarnIcon className="h-3 w-3 shrink-0 text-alert" /> : null}
                        </span>
                        <span className="block truncate">{a.client_name.split(" ")[0]}</span>
                      </Link>
                    ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="text-center text-sm text-muted">Toque num dia para ver os detalhes. Borda vermelha: cliente com alerta de saúde.</p>
    </div>
  );
}

async function MonthView({ date, today }: { date: string; today: string }) {
  const first = `${date.slice(0, 8)}01`;
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = `${date.slice(0, 8)}${String(lastDay).padStart(2, "0")}`;
  const gridStart = mondayOf(first);
  const weeks = Math.ceil(((weekdayOf(first) + 6) % 7 + lastDay) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const [{ items }, hours] = await Promise.all([adminDay(days[0], days[days.length - 1]), listWorkingHours()]);
  const byDay = new Map<string, typeof items>();
  for (const a of items.filter((i) => i.status !== "cancelado")) {
    const k = toDateISO(a.starts_at);
    byDay.set(k, [...(byDay.get(k) ?? []), a]);
  }
  const prevM = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
  const nextM = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const total = [...byDay.entries()].filter(([k]) => k >= first && k <= last).reduce((t, [, v]) => t + v.length, 0);
  return (
    <div className="space-y-4">
      <Nav
        prev={`/admin?v=mes&d=${prevM}`}
        next={`/admin?v=mes&d=${nextM}`}
        title={`${MONTHS[m - 1]} ${y}`}
        sub={`${total} ${total === 1 ? "atendimento" : "atendimentos"}`}
        todayHref={today.slice(0, 7) === date.slice(0, 7) ? undefined : `/admin?v=mes&d=${today}`}
      />
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="grid grid-cols-7 border-b border-line">
          {[1, 2, 3, 4, 5, 6, 0].map((w) => (
            <span key={w} className="py-2 text-center text-[0.7rem] uppercase tracking-wide text-muted">
              {WD[w]}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d, i) => {
            const list = byDay.get(d) ?? [];
            const inMonth = d >= first && d <= last;
            const closed = !hours.some((h) => h.weekday === weekdayOf(d));
            const alert = list.some((a) => a.alerts.length);
            return (
              <Link
                key={d}
                href={`/admin?d=${d}`}
                className={`min-h-[4.5rem] border-line p-1.5 sm:min-h-24 ${i % 7 ? "border-l" : ""} ${i >= 7 ? "border-t" : ""} ${inMonth ? "" : "opacity-40"} ${closed ? "bg-bg/60" : ""}`}
              >
                <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-[0.95rem] font-medium ${d === today ? "bg-ink text-white" : ""}`}>{dayNum(d)}</span>
                {list.length ? (
                  <>
                    <span className="mt-1 flex items-center gap-1 text-[0.72rem] sm:hidden">
                      <span className={`h-1.5 w-1.5 rounded-full ${alert ? "bg-alert" : "bg-ink"}`} />
                      {list.length}
                    </span>
                    <span className="mt-1 hidden space-y-0.5 sm:block">
                      {list.slice(0, 3).map((a) => (
                        <span key={a.id} className={`block truncate text-[0.72rem] ${a.alerts.length ? "text-alert" : ""}`}>
                          {fmtTime(a.starts_at)} {a.client_name.split(" ")[0]}
                        </span>
                      ))}
                      {list.length > 3 ? <span className="block text-[0.72rem] text-muted">+{list.length - 3}</span> : null}
                    </span>
                  </>
                ) : null}
              </Link>
            );
          })}
        </div>
      </div>
      <p className="text-center text-sm text-muted">Toque num dia para ver os horários.</p>
    </div>
  );
}

async function DayView({ date, today }: { date: string; today: string }) {
  const [{ items, blocks }, services, hours, settings, waitlist, url] = await Promise.all([
    adminDay(date),
    listServices(false),
    listWorkingHours(),
    getSettings(),
    waitlistFor(date),
    appUrl(),
  ]);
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
        <Nav
          prev={`/admin?d=${addDays(date, -1)}`}
          next={`/admin?d=${addDays(date, 1)}`}
          title={date === today ? "Hoje" : fmtDayISO(date).split(",")[0]}
          sub={fmtDayISO(date).split(", ")[1] ?? fmtDayISO(date)}
          todayHref={date === today ? undefined : "/admin"}
        />
        <p className="mt-3 text-center text-sm text-muted">
          {dayHours.length ? `Atendimento ${dayHours.map((h) => `${h.start_time}–${h.end_time}`).join(" e ")}` : "Dia sem atendimento padrão"}
          {" · "}
          <span className="whitespace-nowrap">
            {active.length} {active.length === 1 ? "cliente" : "clientes"}
          </span>
        </p>
      </div>

      {date === today ? <Reminders today={today} url={url} address={settings.address} /> : null}

      {waitlist.length ? (
        <Card>
          <h2 className="text-[1.1rem] font-semibold leading-snug">Lista de espera</h2>
          <p className="text-sm text-muted">Querem um horário neste dia. Se abrir vaga, chame pelo WhatsApp.</p>
          <ul className="mt-3 divide-y divide-line">
            {waitlist.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{w.name}</p>
                  <p className="text-sm text-muted">
                    {w.service_name || "Serviço não informado"} · {fmtPhone(w.phone)}
                    {w.contacted_at ? " · chamada" : ""}
                  </p>
                </div>
                <WaitActions
                  id={w.id}
                  contacted={Boolean(w.contacted_at)}
                  href={waLink(
                    w.phone,
                    `oi, ${firstName(w.name)}! abriu um horário em ${fmtDayISO(date)}. quer marcar? é só responder aqui ou agendar pelo app: ${url}/agendar`,
                  )}
                />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <DayTools date={date} services={services.filter((s) => s.active).map(({ id, name, duration_min, is_addon }) => ({ id, name, duration_min, is_addon }))} />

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
                    <p className="font-medium">
                      {fmtTime(r.block.starts_at)}–{fmtTime(r.block.ends_at)} · Bloqueado
                    </p>
                    {r.block.reason ? <p className="text-[0.95rem] text-muted">{r.block.reason}</p> : null}
                  </div>
                  <RemoveBlock id={r.block.id} />
                </div>
              </li>
            ) : (
              <li key={r.item.id}>
                <Card className={r.item.status === "cancelado" ? "opacity-60" : ""}>
                  <div className="flex gap-4">
                    <div className="w-14 shrink-0">
                      <p className={`text-lg font-medium leading-tight ${r.item.status === "cancelado" ? "line-through" : ""}`}>{fmtTime(r.item.starts_at)}</p>
                      <p className="text-sm text-muted">{fmtTime(r.item.ends_at)}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={`/admin/clientes/${r.item.client_id}`} className="text-lg font-medium leading-snug hover:text-accent">
                          {r.item.client_name}
                        </Link>
                        {r.item.status === "cancelado" ? <Badge>Cancelado{r.item.canceled_by === "cliente" ? " pela cliente" : ""}</Badge> : null}
                        {r.item.status === "concluido" ? (
                          <Badge tone="ok">Atendida{r.item.payment_method ? ` · ${PAYMENT_LABEL[r.item.payment_method]}` : ""}</Badge>
                        ) : null}
                        {r.item.status === "faltou" ? <Badge>Faltou</Badge> : null}
                      </div>
                      <p className="text-[0.95rem] text-muted">
                        {r.item.service_name} · {brl(r.item.price_cents)}
                      </p>
                      {r.item.status !== "cancelado" ? <HealthAlerts alerts={r.item.alerts} className="mt-3" /> : null}
                      <CardNotes
                        clientId={r.item.client_id}
                        notes={[
                          r.item.first_visit ? { text: "Primeira vez", tone: "ok" } : null,
                          r.item.anamnese_status === "pendente" ? { text: "Ficha para revisar", tone: "warn", link: true } : null,
                          r.item.anamnese_status === "sem_ficha" ? { text: "Sem ficha", tone: "warn", link: true } : null,
                          r.item.kind === "podologia" && r.item.anamnese_level === "manicure" ? { text: "Ficha só de manicure", tone: "warn", link: true } : null,
                        ]}
                      />
                      {r.item.status !== "cancelado" ? (
                        <a
                          href={waLink(r.item.client_phone, `oi, ${firstName(r.item.client_name)}! `)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1.5 inline-block text-[0.95rem] text-accent underline decoration-1 underline-offset-4"
                        >
                          WhatsApp {fmtPhone(r.item.client_phone)}
                        </a>
                      ) : r.item.cancel_reason ? (
                        <p className="mt-1 text-sm text-muted">Motivo: {r.item.cancel_reason}</p>
                      ) : null}
                    </div>
                  </div>
                  <AppointmentActions
                    id={r.item.id}
                    status={r.item.status}
                    name={firstName(r.item.client_name)}
                    date={toDateISO(r.item.starts_at)}
                    time={fmtTime(r.item.starts_at)}
                    review={
                      r.item.status === "concluido" && settings.google_review_url && !r.item.review_asked_at
                        ? waLink(
                            r.item.client_phone,
                            `oi, ${firstName(r.item.client_name)}! obrigada pela visita. se puder deixar uma avaliação, ajuda muito o meu trabalho: ${settings.google_review_url}`,
                          )
                        : null
                    }
                  />
                </Card>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

/** Lembretes do próximo dia com atendimento (até 3 dias à frente), com mensagem pronta no WhatsApp. */
async function Reminders({ today, url, address }: { today: string; url: string; address: string }) {
  let target = "";
  let list: Awaited<ReturnType<typeof remindersFor>>[number][] = [];
  for (let i = 1; i <= 3 && !list.length; i++) {
    target = addDays(today, i);
    list = [...(await remindersFor(target))];
  }
  if (!list.length) return null;
  const sent = list.filter((r) => r.reminded_at).length;
  const when = target === addDays(today, 1) ? "amanhã" : fmtDayISO(target).split(",")[0];
  return (
    <details className="group rounded-[var(--radius-card)] border border-line bg-surface" open={sent < list.length}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
        <span>
          <span className="text-[1.1rem] font-semibold leading-snug">Lembrar as clientes de {when}</span>
          <span className="block text-sm text-muted">
            {sent} de {list.length} {list.length === 1 ? "lembrete enviado" : "lembretes enviados"}
          </span>
        </span>
        <span aria-hidden className="text-muted transition group-open:rotate-180">
          ⌄
        </span>
      </summary>
      <ul className="divide-y divide-line border-t border-line px-4">
        {list.map((r) => {
          const msg =
            `oi, ${firstName(r.client_name)}! passando para lembrar do seu horário ${when === "amanhã" ? "amanhã" : `na ${when}`}, ` +
            `${fmtDayISO(target).split(", ")[1]}, às ${fmtTime(r.starts_at)}: ${r.service_name.toLowerCase()}.` +
            (address ? ` endereço: ${address}.` : "") +
            ` se precisar trocar ou cancelar, é por aqui: ${url}/minha-conta. até lá!`;
          return (
            <li key={r.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-medium">
                  {fmtTime(r.starts_at)} · {r.client_name}
                </p>
                <p className="text-sm text-muted">
                  {r.service_name}
                  {r.reminded_at ? " · lembrete enviado" : ""}
                </p>
              </div>
              <SendReminder id={r.id} sent={Boolean(r.reminded_at)} href={waLink(r.client_phone, msg)} />
            </li>
          );
        })}
      </ul>
    </details>
  );
}

type Note = { text: string; tone: "ok" | "warn"; link?: boolean } | null;

/** Avisos do atendimento numa linha de texto. O que pede ação (ficha) leva para a página da cliente. */
function CardNotes({ clientId, notes }: { clientId: string; notes: Note[] }) {
  const list = notes.filter((n): n is NonNullable<Note> => n !== null);
  if (!list.length) return null;
  return (
    <p className="mt-2.5 text-sm font-medium">
      {list.map((n, i) => (
        <span key={n.text}>
          {i ? <span className="text-muted"> · </span> : null}
          {n.link ? (
            <Link href={`/admin/clientes/${clientId}`} className="text-warn underline decoration-1 underline-offset-4">
              {n.text}
            </Link>
          ) : (
            <span className={n.tone === "warn" ? "text-warn" : "text-accent"}>{n.text}</span>
          )}
        </span>
      ))}
    </p>
  );
}
