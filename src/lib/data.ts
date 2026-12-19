import "server-only";
import type postgres from "postgres";
import { sql } from "./db";
import { decryptJson } from "./crypto";
import { healthAlerts, type AnamneseData, type Level } from "@/content/anamnese";
import { addDays, dayRange, hhmm, minutesOf, todayISO, weekdayOf, zonedToUtc } from "./time";
import { getGoogleBusy } from "./gcal";
import { TERM_VERSION } from "@/content/termo";

export type Settings = {
  studio_name: string;
  professional_name: string;
  address: string;
  whatsapp: string;
  slot_step_min: number;
  min_notice_hours: number;
  max_days_ahead: number;
  cancel_limit_hours: number;
  buffer_min: number;
  google_review_url: string;
};

export type Service = {
  id: string;
  name: string;
  description: string;
  duration_min: number;
  price_cents: number;
  active: boolean;
  sort: number;
  kind: Level;
  is_addon: boolean;
  return_days: number | null;
};

export type WorkingHour = { id: string; weekday: number; start_time: string; end_time: string };

export async function getSettings(): Promise<Settings> {
  const [s] = await sql<Settings[]>`
    select studio_name, professional_name, address, whatsapp, slot_step_min, min_notice_hours, max_days_ahead, cancel_limit_hours,
      buffer_min, google_review_url
    from settings where id = 1`;
  return s;
}

export async function listServices(onlyActive = true): Promise<Service[]> {
  return onlyActive
    ? sql<Service[]>`select id, name, description, duration_min, price_cents, active, sort, kind, is_addon, return_days from services where active order by sort, name`
    : sql<Service[]>`select id, name, description, duration_min, price_cents, active, sort, kind, is_addon, return_days from services order by is_addon, active desc, sort, name`;
}

export async function getService(id: string): Promise<Service | null> {
  if (!isUuid(id)) return null;
  const [s] = await sql<Service[]>`select id, name, description, duration_min, price_cents, active, sort, kind, is_addon, return_days from services where id = ${id}`;
  return s ?? null;
}

export async function listWorkingHours(): Promise<WorkingHour[]> {
  return sql<WorkingHour[]>`
    select id, weekday, to_char(start_time, 'HH24:MI') as start_time, to_char(end_time, 'HH24:MI') as end_time
    from working_hours order by weekday, start_time`;
}

export function isUuid(s: unknown): s is string {
  return typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

export type Booking = {
  main: Service;
  addons: Service[];
  minutes: number;
  cents: number;
  name: string;
  kind: Level;
  items: { id: string; name: string; min: number; cents: number }[];
};

/** Junta serviço principal + adicionais: duração e preço somados, nome composto, tipo (podologia se algum item for). */
export async function resolveBooking(serviceId: string, addonIds: string[] = [], allowInactive = false): Promise<Booking | null> {
  const main = await getService(serviceId);
  if (!main || main.is_addon || (!main.active && !allowInactive)) return null;
  const ids = [...new Set(addonIds.filter(isUuid))].slice(0, 5);
  const addons = ids.length
    ? (await listServices(false)).filter((s) => ids.includes(s.id) && s.is_addon && (s.active || allowInactive))
    : [];
  const all = [main, ...addons];
  return {
    main,
    addons,
    minutes: all.reduce((t, s) => t + s.duration_min, 0),
    cents: all.reduce((t, s) => t + s.price_cents, 0),
    name: all.map((s) => s.name).join(" + "),
    kind: all.some((s) => s.kind === "podologia") ? "podologia" : "manicure",
    items: all.map((s) => ({ id: s.id, name: s.name, min: s.duration_min, cents: s.price_cents })),
  };
}

type Busy = { start: Date; end: Date; appt?: boolean };

async function busyBetween(from: Date, to: Date, ignoreAppointmentId?: string): Promise<Busy[]> {
  const [appts, blocks, google] = await Promise.all([
    sql<Busy[]>`select starts_at as start, ends_at as end, true as appt from appointments
      where status <> 'cancelado' and starts_at < ${to} and ends_at > ${from}
      and id <> ${ignoreAppointmentId ?? "00000000-0000-0000-0000-000000000000"}`,
    sql<Busy[]>`select starts_at as start, ends_at as end from blocks where starts_at < ${to} and ends_at > ${from}`,
    getGoogleBusy(from, to),
  ]);
  return [...appts, ...blocks, ...google];
}

/**
 * Horários livres por dia para um serviço (com adicionais).
 * Começos possíveis: a grade (de slot_step_min em slot_step_min) e logo depois de cada atendimento + intervalo,
 * para não perder tempo quando o intervalo não cai redondo na grade.
 * Entre um atendimento e outro ficam buffer_min minutos livres (higienização). Bloqueios e Google não têm intervalo.
 */
export async function getAvailability(
  serviceId: string,
  addonIds: string[] = [],
  fromISO?: string,
  days?: number,
  ignoreAppointmentId?: string,
): Promise<{ days: { date: string; times: string[]; open: boolean }[] }> {
  const [settings, booking, hours] = await Promise.all([getSettings(), resolveBooking(serviceId, addonIds), listWorkingHours()]);
  if (!booking) return { days: [] };
  const duration = booking.minutes;
  const gap = settings.buffer_min * 60_000;
  const start = fromISO ?? todayISO();
  const count = Math.min(days ?? settings.max_days_ahead, settings.max_days_ahead);
  const [rangeStart] = dayRange(start);
  const [, rangeEnd] = dayRange(addDays(start, count - 1));
  const busy = await busyBetween(rangeStart, rangeEnd, ignoreAppointmentId);
  const earliest = Date.now() + settings.min_notice_hours * 3600_000;
  const lastAllowed = addDays(todayISO(), settings.max_days_ahead);
  const clash = (s: Date, e: Date) =>
    busy.some((b) =>
      b.appt ? b.start.getTime() - gap < e.getTime() && b.end.getTime() + gap > s.getTime() : b.start < e && b.end > s,
    );

  const out: { date: string; times: string[]; open: boolean }[] = [];
  for (let i = 0; i < count; i++) {
    const date = addDays(start, i);
    if (date > lastAllowed) break;
    const wd = weekdayOf(date);
    const [dayStart, dayEnd] = dayRange(date);
    const times = new Set<string>();
    const dayHours = hours.filter((h) => h.weekday === wd);
    // dia aberto = tem expediente e não está todo bloqueado (folga, feriado)
    const open =
      dayHours.length > 0 &&
      !busy.some(
        (b) =>
          !b.appt &&
          b.start <= zonedToUtc(date, dayHours[0].start_time) &&
          b.end >= zonedToUtc(date, dayHours[dayHours.length - 1].end_time),
      );
    for (const wh of dayHours) {
      const startMin = minutesOf(wh.start_time);
      const endMin = minutesOf(wh.end_time);
      const candidates = new Set<number>();
      for (let t = startMin; t + duration <= endMin; t += settings.slot_step_min) candidates.add(t);
      for (const b of busy) {
        if (!b.appt || b.end < dayStart || b.end > dayEnd) continue;
        const t = Math.round((b.end.getTime() + gap - dayStart.getTime()) / 60_000);
        if (t >= startMin && t + duration <= endMin) candidates.add(t);
      }
      for (const t of candidates) {
        const s = zonedToUtc(date, hhmm(t));
        const e = new Date(s.getTime() + duration * 60_000);
        if (s.getTime() < earliest || clash(s, e)) continue;
        times.add(hhmm(t));
      }
    }
    out.push({ date, times: [...times].sort(), open });
  }
  return { days: out };
}

export async function isSlotAvailable(
  serviceId: string,
  addonIds: string[],
  dateISO: string,
  time: string,
  ignoreAppointmentId?: string,
): Promise<boolean> {
  const { days } = await getAvailability(serviceId, addonIds, dateISO, 1, ignoreAppointmentId);
  return days[0]?.date === dateISO && days[0].times.includes(time);
}

/**
 * Conferência final, dentro da transação que já tem a trava: algum atendimento ou bloqueio ocupa esse intervalo?
 * Usa só a conexão da transação. Chamar o banco por fora aqui dentro prende o pooler.
 */
export async function slotTakenTx(
  tx: postgres.TransactionSql,
  startsAt: Date,
  endsAt: Date,
  bufferMin: number,
  ignoreAppointmentId?: string,
): Promise<boolean> {
  const gap = bufferMin * 60_000;
  const [r] = await tx<{ taken: boolean }[]>`
    select exists (
      select 1 from appointments
      where status <> 'cancelado' and starts_at < ${new Date(endsAt.getTime() + gap)} and ends_at > ${new Date(startsAt.getTime() - gap)}
        and id <> ${ignoreAppointmentId ?? "00000000-0000-0000-0000-000000000000"}
    ) or exists (
      select 1 from blocks where starts_at < ${endsAt} and ends_at > ${startsAt}
    ) as taken`;
  return r.taken;
}

// ---------- Clientes ----------

export type Client = {
  id: string;
  name: string;
  phone: string;
  admin_notes: string;
  created_at: Date;
  created_by: string;
  has_pin: boolean;
};

export async function getClient(id: string): Promise<Client | null> {
  if (!isUuid(id)) return null;
  const [c] = await sql<Client[]>`
    select id, name, phone, admin_notes, created_at, created_by, (pin_hash is not null) as has_pin from clients where id = ${id}`;
  return c ?? null;
}

export async function hasCurrentConsent(clientId: string): Promise<boolean> {
  const [r] = await sql`select 1 from consents where client_id = ${clientId} and term_version = ${TERM_VERSION} limit 1`;
  return Boolean(r);
}

export async function listConsents(clientId: string) {
  return sql<{ term_version: string; accepted_at: Date; channel: string; ip: string | null; recorded_by: string | null }[]>`
    select term_version, accepted_at, channel, ip, recorded_by from consents where client_id = ${clientId} order by accepted_at desc`;
}

export type Anamnese = {
  id: string;
  level: Level;
  data: AnamneseData;
  filled_by: string;
  status: "pendente" | "revisada";
  reviewed_at: Date | null;
  reviewed_by: string | null;
  review_notes: string;
  created_at: Date;
};

type AnamneseRow = Omit<Anamnese, "data" | "review_notes"> & { data_enc: string; review_notes_enc: string | null };

function decodeAnamnese(r: AnamneseRow): Anamnese {
  const { data_enc, review_notes_enc, ...rest } = r;
  return {
    ...rest,
    data: decryptJson<AnamneseData>(data_enc),
    review_notes: review_notes_enc ? decryptJson<string>(review_notes_enc) : "",
  };
}

export async function latestAnamnese(clientId: string): Promise<Anamnese | null> {
  const [r] = await sql<AnamneseRow[]>`
    select id, level, data_enc, filled_by, status, reviewed_at, reviewed_by, review_notes_enc, created_at
    from anamneses where client_id = ${clientId} order by created_at desc limit 1`;
  return r ? decodeAnamnese(r) : null;
}

export async function anamneseHistory(clientId: string): Promise<Anamnese[]> {
  const rows = await sql<AnamneseRow[]>`
    select id, level, data_enc, filled_by, status, reviewed_at, reviewed_by, review_notes_enc, created_at
    from anamneses where client_id = ${clientId} order by created_at desc`;
  return rows.map(decodeAnamnese);
}

export type Appointment = {
  id: string;
  client_id: string;
  service_name: string;
  price_cents: number;
  starts_at: Date;
  ends_at: Date;
  status: "confirmado" | "concluido" | "faltou" | "cancelado";
  created_by: string;
  canceled_by: string | null;
  cancel_reason: string | null;
  notes: string;
  gcal_event_id: string | null;
  kind: Level;
  items: { id: string; name: string; min: number; cents: number }[];
  payment_method: PaymentMethod | null;
  reminded_at: Date | null;
  review_asked_at: Date | null;
};

export type PaymentMethod = "pix" | "dinheiro" | "cartao" | "outro";
export const PAYMENT_LABEL: Record<PaymentMethod, string> = { pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão", outro: "Outro" };

type ApptRow = Omit<Appointment, "notes"> & { notes_enc: string | null };
const decodeAppt = ({ notes_enc, ...r }: ApptRow): Appointment => ({
  ...r,
  notes: notes_enc ? decryptJson<string>(notes_enc) : "",
});

export async function clientAppointments(clientId: string): Promise<Appointment[]> {
  const rows = await sql<ApptRow[]>`
    select id, client_id, service_name, price_cents, starts_at, ends_at, status, created_by, canceled_by, cancel_reason, notes_enc, gcal_event_id, kind, items, payment_method, reminded_at, review_asked_at
    from appointments where client_id = ${clientId} order by starts_at desc`;
  return rows.map(decodeAppt);
}

export async function getAppointment(id: string): Promise<Appointment | null> {
  if (!isUuid(id)) return null;
  const [r] = await sql<ApptRow[]>`
    select id, client_id, service_name, price_cents, starts_at, ends_at, status, created_by, canceled_by, cancel_reason, notes_enc, gcal_event_id, kind, items, payment_method, reminded_at, review_asked_at
    from appointments where id = ${id}`;
  return r ? decodeAppt(r) : null;
}

// ---------- Agenda do dia (admin) ----------

export type DayItem = Appointment & {
  client_name: string;
  client_phone: string;
  alerts: { label: string; detail?: string }[];
  anamnese_status: "pendente" | "revisada" | "sem_ficha";
  anamnese_level: Level | null;
  first_visit: boolean;
};

export async function adminDay(dateISO: string, untilISO?: string) {
  const [from] = dayRange(dateISO);
  const [, to] = dayRange(untilISO ?? dateISO);
  const rows = await sql<(ApptRow & { client_name: string; client_phone: string; data_enc: string | null; an_status: string | null; an_level: Level | null; prev: number })[]>`
    select a.id, a.client_id, a.service_name, a.price_cents, a.starts_at, a.ends_at, a.status, a.created_by, a.canceled_by, a.cancel_reason,
           a.notes_enc, a.gcal_event_id, a.kind, a.items, a.payment_method, a.reminded_at, a.review_asked_at, c.name as client_name, c.phone as client_phone, an.data_enc, an.status as an_status, an.level as an_level,
           (select count(*)::int from appointments p where p.client_id = a.client_id and p.status = 'concluido' and p.starts_at < a.starts_at) as prev
    from appointments a
    join clients c on c.id = a.client_id
    left join lateral (
      select data_enc, status, level from anamneses x where x.client_id = a.client_id order by created_at desc limit 1
    ) an on true
    where a.starts_at >= ${from} and a.starts_at < ${to}
    order by a.starts_at, a.status = 'cancelado'`;
  const items: DayItem[] = rows.map((r) => {
    const { data_enc, an_status, an_level, prev, ...rest } = r;
    return {
      ...decodeAppt(rest),
      client_name: r.client_name,
      client_phone: r.client_phone,
      alerts: data_enc ? healthAlerts(decryptJson<AnamneseData>(data_enc)) : [],
      anamnese_status: (an_status as "pendente" | "revisada" | null) ?? "sem_ficha",
      anamnese_level: an_level,
      first_visit: prev === 0,
    };
  });
  const blocks = await sql<{ id: string; starts_at: Date; ends_at: Date; reason: string }[]>`
    select id, starts_at, ends_at, reason from blocks where starts_at < ${to} and ends_at > ${from} order by starts_at`;
  return { items, blocks };
}

export async function searchClients(q: string) {
  const term = q.trim();
  const digits = term.replace(/\D/g, "");
  return sql<{ id: string; name: string; phone: string; created_at: Date; last_visit: Date | null; next_visit: Date | null; pending: boolean }[]>`
    select c.id, c.name, c.phone, c.created_at,
      (select max(starts_at) from appointments a where a.client_id = c.id and a.status = 'concluido') as last_visit,
      (select min(starts_at) from appointments a where a.client_id = c.id and a.status = 'confirmado' and a.starts_at > now()) as next_visit,
      coalesce((select status = 'pendente' from anamneses x where x.client_id = c.id order by created_at desc limit 1), false) as pending
    from clients c
    where ${term === "" ? sql`true` : sql`(unaccent_lower(c.name) like '%' || unaccent_lower(${term}) || '%'
      ${digits.length >= 3 ? sql`or c.phone like ${"%" + digits + "%"}` : sql``})`}
    order by c.name
    limit 100`;
}

export async function pendingReviews(): Promise<number> {
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from clients c
    where (select status from anamneses x where x.client_id = c.id order by created_at desc limit 1) = 'pendente'`;
  return r.n;
}

// ---------- Lembretes, lista de espera, resumo ----------

/** Atendimentos confirmados de um dia, para mandar lembrete pelo WhatsApp. */
export async function remindersFor(dateISO: string) {
  const [from, to] = dayRange(dateISO);
  return sql<{ id: string; starts_at: Date; service_name: string; reminded_at: Date | null; client_name: string; client_phone: string }[]>`
    select a.id, a.starts_at, a.service_name, a.reminded_at, c.name as client_name, c.phone as client_phone
    from appointments a join clients c on c.id = a.client_id
    where a.status = 'confirmado' and a.starts_at >= ${from} and a.starts_at < ${to}
    order by a.starts_at`;
}

export type WaitItem = { id: string; day: string; name: string; phone: string; service_name: string; created_at: Date; contacted_at: Date | null };

export async function waitlistFor(dateISO: string, untilISO?: string): Promise<WaitItem[]> {
  return sql<WaitItem[]>`
    select id, to_char(day, 'YYYY-MM-DD') as day, name, phone, service_name, created_at, contacted_at
    from waitlist where day between ${dateISO} and ${untilISO ?? dateISO} order by day, created_at`;
}

export type MonthSummary = {
  revenue: number;
  byMethod: { method: PaymentMethod | null; cents: number; n: number }[];
  done: number;
  noShow: number;
  canceledClient: number;
  canceledAdmin: number;
  newClients: number;
  topServices: { name: string; n: number }[];
};

export async function monthSummary(monthISO: string): Promise<MonthSummary> {
  const first = `${monthISO.slice(0, 7)}-01`;
  const [y, m] = first.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const [from] = dayRange(first);
  const [to] = dayRange(next);
  const [[c], byMethod, top, [nc]] = await Promise.all([
    sql<{ revenue: number; done: number; no_show: number; cx_client: number; cx_admin: number }[]>`
      select coalesce(sum(price_cents) filter (where status = 'concluido'), 0)::int as revenue,
             count(*) filter (where status = 'concluido')::int as done,
             count(*) filter (where status = 'faltou')::int as no_show,
             count(*) filter (where status = 'cancelado' and canceled_by = 'cliente')::int as cx_client,
             count(*) filter (where status = 'cancelado' and canceled_by = 'admin')::int as cx_admin
      from appointments where starts_at >= ${from} and starts_at < ${to}`,
    sql<{ method: PaymentMethod | null; cents: number; n: number }[]>`
      select payment_method as method, sum(price_cents)::int as cents, count(*)::int as n
      from appointments where status = 'concluido' and starts_at >= ${from} and starts_at < ${to}
      group by payment_method order by cents desc`,
    sql<{ name: string; n: number }[]>`
      select coalesce(items->0->>'name', service_name) as name, count(*)::int as n
      from appointments where status = 'concluido' and starts_at >= ${from} and starts_at < ${to}
      group by 1 order by n desc, name limit 5`,
    sql<{ n: number }[]>`select count(*)::int as n from clients where created_at >= ${from} and created_at < ${to}`,
  ]);
  return {
    revenue: c.revenue,
    byMethod,
    done: c.done,
    noShow: c.no_show,
    canceledClient: c.cx_client,
    canceledAdmin: c.cx_admin,
    newClients: nc.n,
    topServices: top,
  };
}

/**
 * Clientes para chamar de volta, sem horário futuro marcado:
 * "retorno" = o último serviço tem retorno sugerido e o prazo já venceu;
 * "sumida" = sem atendimento há mais de 60 dias.
 */
export async function clientsToCallBack() {
  return sql<{ id: string; name: string; phone: string; last_visit: Date; last_service: string; return_days: number | null; reason: "retorno" | "sumida" }[]>`
    with last as (
      select distinct on (a.client_id) a.client_id, a.starts_at, a.service_id, coalesce(a.items->0->>'name', a.service_name) as service_name
      from appointments a where a.status = 'concluido' order by a.client_id, a.starts_at desc
    )
    select c.id, c.name, c.phone, l.starts_at as last_visit, l.service_name as last_service, s.return_days,
      case when s.return_days is not null and l.starts_at + make_interval(days => s.return_days) <= now()
                and l.starts_at > now() - interval '60 days' then 'retorno' else 'sumida' end as reason
    from last l
    join clients c on c.id = l.client_id
    left join services s on s.id = l.service_id
    where not exists (select 1 from appointments f where f.client_id = c.id and f.status = 'confirmado' and f.starts_at > now())
      and ((s.return_days is not null and l.starts_at + make_interval(days => s.return_days) <= now())
           or l.starts_at < now() - interval '60 days')
    order by l.starts_at
    limit 50`;
}
