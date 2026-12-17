import "server-only";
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
};

export type WorkingHour = { id: string; weekday: number; start_time: string; end_time: string };

export async function getSettings(): Promise<Settings> {
  const [s] = await sql<Settings[]>`
    select studio_name, professional_name, address, whatsapp, slot_step_min, min_notice_hours, max_days_ahead, cancel_limit_hours
    from settings where id = 1`;
  return s;
}

export async function listServices(onlyActive = true): Promise<Service[]> {
  return onlyActive
    ? sql<Service[]>`select id, name, description, duration_min, price_cents, active, sort, kind, is_addon from services where active order by sort, name`
    : sql<Service[]>`select id, name, description, duration_min, price_cents, active, sort, kind, is_addon from services order by is_addon, active desc, sort, name`;
}

export async function getService(id: string): Promise<Service | null> {
  if (!isUuid(id)) return null;
  const [s] = await sql<Service[]>`select id, name, description, duration_min, price_cents, active, sort, kind, is_addon from services where id = ${id}`;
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

type Busy = { start: Date; end: Date };

async function busyBetween(from: Date, to: Date, ignoreAppointmentId?: string): Promise<Busy[]> {
  const [appts, blocks, google] = await Promise.all([
    sql<Busy[]>`select starts_at as start, ends_at as end from appointments
      where status <> 'cancelado' and starts_at < ${to} and ends_at > ${from}
      and id <> ${ignoreAppointmentId ?? "00000000-0000-0000-0000-000000000000"}`,
    sql<Busy[]>`select starts_at as start, ends_at as end from blocks where starts_at < ${to} and ends_at > ${from}`,
    getGoogleBusy(from, to),
  ]);
  return [...appts, ...blocks, ...google];
}

/**
 * Horários livres por dia para um serviço.
 * Retorna { "2026-12-18": ["09:00", "09:30", ...], ... } para cada dia do período (lista vazia = sem horário).
 */
export async function getAvailability(serviceId: string, addonIds: string[] = [], fromISO?: string, days?: number): Promise<{
  days: { date: string; times: string[] }[];
}> {
  const [settings, booking, hours] = await Promise.all([getSettings(), resolveBooking(serviceId, addonIds), listWorkingHours()]);
  if (!booking) return { days: [] };
  const duration = booking.minutes;
  const start = fromISO ?? todayISO();
  const count = Math.min(days ?? settings.max_days_ahead, settings.max_days_ahead);
  const [rangeStart] = dayRange(start);
  const [, rangeEnd] = dayRange(addDays(start, count - 1));
  const busy = await busyBetween(rangeStart, rangeEnd);
  const earliest = Date.now() + settings.min_notice_hours * 3600_000;
  const lastAllowed = addDays(todayISO(), settings.max_days_ahead);

  const out: { date: string; times: string[] }[] = [];
  for (let i = 0; i < count; i++) {
    const date = addDays(start, i);
    if (date > lastAllowed) break;
    const wd = weekdayOf(date);
    const times: string[] = [];
    for (const wh of hours.filter((h) => h.weekday === wd)) {
      const endMin = minutesOf(wh.end_time);
      for (let t = minutesOf(wh.start_time); t + duration <= endMin; t += settings.slot_step_min) {
        const s = zonedToUtc(date, hhmm(t));
        const e = new Date(s.getTime() + duration * 60_000);
        if (s.getTime() < earliest) continue;
        if (busy.some((b) => b.start < e && b.end > s)) continue;
        times.push(hhmm(t));
      }
    }
    out.push({ date, times: [...new Set(times)].sort() });
  }
  return { days: out };
}

export async function isSlotAvailable(serviceId: string, addonIds: string[], dateISO: string, time: string): Promise<boolean> {
  const { days } = await getAvailability(serviceId, addonIds, dateISO, 1);
  return days[0]?.date === dateISO && days[0].times.includes(time);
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
};

type ApptRow = Omit<Appointment, "notes"> & { notes_enc: string | null };
const decodeAppt = ({ notes_enc, ...r }: ApptRow): Appointment => ({
  ...r,
  notes: notes_enc ? decryptJson<string>(notes_enc) : "",
});

export async function clientAppointments(clientId: string): Promise<Appointment[]> {
  const rows = await sql<ApptRow[]>`
    select id, client_id, service_name, price_cents, starts_at, ends_at, status, created_by, canceled_by, cancel_reason, notes_enc, gcal_event_id, kind
    from appointments where client_id = ${clientId} order by starts_at desc`;
  return rows.map(decodeAppt);
}

export async function getAppointment(id: string): Promise<Appointment | null> {
  if (!isUuid(id)) return null;
  const [r] = await sql<ApptRow[]>`
    select id, client_id, service_name, price_cents, starts_at, ends_at, status, created_by, canceled_by, cancel_reason, notes_enc, gcal_event_id, kind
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
           a.notes_enc, a.gcal_event_id, a.kind, c.name as client_name, c.phone as client_phone, an.data_enc, an.status as an_status, an.level as an_level,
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
