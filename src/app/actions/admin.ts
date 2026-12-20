"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { sql } from "@/lib/db";
import { randomInt } from "node:crypto";
import { encryptJson, hashPin, sha256 } from "@/lib/crypto";
import { isWeakPin } from "@/lib/pin";
import {
  audit,
  endAdminSession,
  isAdminEmail,
  recordAttempt,
  requestMeta,
  requireAdmin,
  startAdminSession,
  tooManyAttempts,
} from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import { getSettings, isUuid, resolveBooking, type PaymentMethod } from "@/lib/data";
import { cleanAnamnese, type Level } from "@/content/anamnese";
import { TERM_VERSION, termPlainText, termVars } from "@/content/termo";
import { addDays, isDateISO, zonedToUtc } from "@/lib/time";
import { resyncAppointment, syncAppointment, syncBlockCreate, syncBlockDelete, syncPending, testGoogle } from "@/lib/gcal";
import { notifyAdmins, pushConfigured } from "@/lib/push";
import type { Result } from "./cliente";

// ---------- Login ----------

export async function loginAdmin(_: unknown, form: FormData): Promise<{ error?: string; email?: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Preencha e-mail e senha.", email };
  const key = `adm:${email}`;
  if (await tooManyAttempts(key)) return { error: "Muitas tentativas. Espere 15 minutos.", email };

  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  const ok = !error && Boolean(data.user) && isAdminEmail(email);
  await recordAttempt(key, ok);
  if (!ok || !data.user) return { error: "E-mail ou senha incorretos.", email };
  await supabase.auth.signOut().catch(() => {});
  await startAdminSession({ email, userId: data.user.id });
  redirect("/admin");
}

/** Troca a senha do painel. Confere a senha atual antes, com o mesmo limite de tentativas do login. */
export async function changeAdminPassword(current: string, next: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!current) return { ok: false, error: "Digite a senha atual.", fields: { current: "Digite a senha atual." } };
  if (next.length < 8) return { ok: false, error: "A senha nova precisa ter pelo menos 8 caracteres.", fields: { next: "Mínimo de 8 caracteres." } };
  if (next === current) return { ok: false, error: "A senha nova precisa ser diferente da atual.", fields: { next: "Igual à atual." } };
  const key = `pwd:${admin.email}`;
  if (await tooManyAttempts(key)) return { ok: false, error: "Muitas tentativas. Espere 15 minutos." };

  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: admin.email, password: current });
  await recordAttempt(key, !error);
  if (error) return { ok: false, error: "Senha atual incorreta.", fields: { current: "Senha atual incorreta." } };
  const { error: upErr } = await supabase.auth.updateUser({ password: next });
  await supabase.auth.signOut().catch(() => {});
  if (upErr) return { ok: false, error: "Não deu para trocar a senha agora. Tente de novo em instantes." };
  await audit(`admin:${admin.email}`, "trocou_senha", null);
  return { ok: true };
}

export async function logoutAdmin() {
  await endAdminSession();
  redirect("/admin/login");
}

// ---------- Agenda ----------

const PAYMENTS: PaymentMethod[] = ["pix", "dinheiro", "cartao", "outro"];

export async function setAppointmentStatus(
  id: string,
  status: "concluido" | "faltou" | "confirmado",
  payment?: PaymentMethod | null,
): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(id) || !["concluido", "faltou", "confirmado"].includes(status)) return { ok: false, error: "Inválido." };
  const pay = status === "concluido" && payment && PAYMENTS.includes(payment) ? payment : null;
  await sql`update appointments set status = ${status}, payment_method = ${pay} where id = ${id} and status <> 'cancelado'`;
  await audit(`admin:${admin.email}`, `status_${status}`, null, id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function cancelAppointment(id: string, reason: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Inválido." };
  await sql`update appointments set status = 'cancelado', canceled_at = now(), canceled_by = 'admin',
            cancel_reason = ${reason.trim().slice(0, 300) || null} where id = ${id}`;
  await audit(`admin:${admin.email}`, "cancelou", null, id);
  after(() => syncAppointment(id));
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function saveAppointmentNotes(id: string, notes: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Inválido." };
  const clean = notes.trim().slice(0, 5000);
  const [a] = await sql<{ client_id: string }[]>`
    update appointments set notes_enc = ${clean ? encryptJson(clean) : null} where id = ${id} returning client_id`;
  if (a) await audit(`admin:${admin.email}`, "anotacao_atendimento", a.client_id, id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Agendamento feito pela profissional (ex.: cliente ligou). Pode ser fora do horário padrão, mas nunca sobreposto. */
export async function adminBook(input: { clientId: string; serviceId: string; addonIds?: string[]; date: string; time: string }): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(input.clientId) || !isDateISO(input.date) || !/^\d{2}:\d{2}$/.test(input.time))
    return { ok: false, error: "Preencha cliente, serviço, dia e horário." };
  const booking = await resolveBooking(input.serviceId, input.addonIds ?? [], true);
  if (!booking) return { ok: false, error: "Escolha o serviço." };
  const startsAt = zonedToUtc(input.date, input.time);
  const endsAt = new Date(startsAt.getTime() + booking.minutes * 60_000);
  try {
    const id = await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(7300001)`;
      const [row] = await tx<{ id: string }[]>`
        insert into appointments (client_id, service_id, service_name, price_cents, starts_at, ends_at, created_by, kind, items)
        values (${input.clientId}, ${booking.main.id}, ${booking.name}, ${booking.cents}, ${startsAt}, ${endsAt}, 'admin', ${booking.kind}, ${sql.json(booking.items)})
        returning id`;
      return row.id;
    });
    await audit(`admin:${admin.email}`, "agendou", input.clientId, id);
    after(() => syncAppointment(id));
  } catch (err) {
    if (String(err).includes("appointments_no_overlap"))
      return { ok: false, error: "Já existe um atendimento nesse horário." };
    throw err;
  }
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function createBlock(input: {
  date: string;
  start: string;
  end: string;
  reason: string;
  allDay: boolean;
  until?: string; // último dia, para folga de vários dias (só com allDay)
}): Promise<Result> {
  const admin = await requireAdmin();
  if (!isDateISO(input.date)) return { ok: false, error: "Escolha o dia." };
  const until = input.allDay && input.until && isDateISO(input.until) ? input.until : input.date;
  if (until < input.date) return { ok: false, error: "O último dia precisa ser depois do primeiro." };
  if (until > addDays(input.date, 120)) return { ok: false, error: "Bloqueie no máximo 120 dias de uma vez." };
  const start = input.allDay ? "00:00" : input.start;
  const end = input.allDay ? "00:00" : input.end;
  if (!input.allDay && (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || end <= start))
    return { ok: false, error: "O fim precisa ser depois do início." };
  const s = zonedToUtc(input.date, start);
  const e = input.allDay ? zonedToUtc(addDays(until, 1), "00:00") : zonedToUtc(input.date, end);
  const [row] = await sql<{ id: string }[]>`
    insert into blocks (starts_at, ends_at, reason, created_by)
    values (${s}, ${e}, ${input.reason.trim().slice(0, 120)}, ${admin.email}) returning id`;
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from appointments where status = 'confirmado' and starts_at < ${e} and ends_at > ${s}`;
  after(() => syncBlockCreate(row.id));
  revalidatePath("/admin", "layout");
  return n > 0
    ? { ok: false, error: `Bloqueio criado, mas há ${n} agendamento(s) nesse período. Cancele ou avise a cliente.` }
    : { ok: true };
}

export async function deleteBlock(id: string): Promise<Result> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Inválido." };
  const [b] = await sql<{ gcal_event_id: string | null }[]>`delete from blocks where id = ${id} returning gcal_event_id`;
  if (b) after(() => syncBlockDelete(b.gcal_event_id));
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Remarcar pelo painel: pode ser fora do horário padrão, só não pode sobrepor outro atendimento. */
export async function adminReschedule(id: string, date: string, time: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(id) || !isDateISO(date) || !/^\d{2}:\d{2}$/.test(time)) return { ok: false, error: "Escolha dia e horário." };
  const [a] = await sql<{ starts_at: Date; ends_at: Date; client_id: string; status: string }[]>`
    select starts_at, ends_at, client_id, status from appointments where id = ${id}`;
  if (!a || a.status !== "confirmado") return { ok: false, error: "Só dá para remarcar horário confirmado." };
  const startsAt = zonedToUtc(date, time);
  const endsAt = new Date(startsAt.getTime() + (a.ends_at.getTime() - a.starts_at.getTime()));
  try {
    await sql`update appointments set starts_at = ${startsAt}, ends_at = ${endsAt}, rescheduled_at = now(), reminded_at = null where id = ${id}`;
  } catch (err) {
    if (String(err).includes("appointments_no_overlap")) return { ok: false, error: "Já existe um atendimento nesse horário." };
    throw err;
  }
  await audit(`admin:${admin.email}`, "remarcou", a.client_id, id);
  after(() => resyncAppointment(id));
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Marca que o lembrete/pedido de avaliação foi aberto no WhatsApp. */
export async function markSent(id: string, what: "lembrete" | "avaliacao"): Promise<Result> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Inválido." };
  if (what === "lembrete") await sql`update appointments set reminded_at = now() where id = ${id}`;
  else await sql`update appointments set review_asked_at = now() where id = ${id}`;
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function waitlistAction(id: string, action: "chamada" | "remover"): Promise<Result> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Inválido." };
  if (action === "chamada") await sql`update waitlist set contacted_at = now() where id = ${id}`;
  else await sql`delete from waitlist where id = ${id}`;
  revalidatePath("/admin", "layout");
  return { ok: true };
}

// ---------- Avisos no celular (Web Push) ----------

export async function pushSubscribe(sub: { endpoint: string; keys: { p256dh: string; auth: string } }): Promise<Result> {
  const admin = await requireAdmin();
  if (!pushConfigured()) return { ok: false, error: "Avisos ainda não configurados no servidor." };
  const endpoint = String(sub?.endpoint ?? "");
  if (!/^https:\/\//.test(endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false, error: "Inscrição inválida." };
  const { userAgent } = await requestMeta();
  await sql`insert into push_subscriptions (endpoint, p256dh, auth, admin_email, user_agent)
    values (${endpoint}, ${sub.keys.p256dh}, ${sub.keys.auth}, ${admin.email}, ${userAgent ?? ""})
    on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, admin_email = excluded.admin_email`;
  return { ok: true };
}

export async function pushUnsubscribe(endpoint: string): Promise<Result> {
  await requireAdmin();
  await sql`delete from push_subscriptions where endpoint = ${String(endpoint)}`;
  return { ok: true };
}

export async function pushTest(): Promise<Result<{ sent: number }>> {
  await requireAdmin();
  const r = await notifyAdmins({ title: "Avisos ligados", body: "Você vai receber aqui os novos horários e cancelamentos.", url: "/admin" });
  if (!r.sent) return { ok: false, error: "Nenhum aparelho recebeu. Ative os avisos de novo neste celular." };
  return { ok: true, sent: r.sent };
}

// ---------- Clientes ----------

export async function createClientAdmin(input: { name: string; phone: string }): Promise<Result<{ id: string }>> {
  const admin = await requireAdmin();
  const name = input.name.trim().replace(/\s+/g, " ").slice(0, 120);
  const phone = normalizePhone(input.phone);
  if (name.length < 2) return { ok: false, error: "Escreva o nome." };
  if (!phone) return { ok: false, error: "Confira o WhatsApp com DDD." };
  const [exists] = await sql<{ id: string }[]>`select id from clients where phone = ${phone}`;
  if (exists) return { ok: false, error: "Já existe cliente com esse WhatsApp." };
  const [row] = await sql<{ id: string }[]>`
    insert into clients (name, phone, created_by) values (${name}, ${phone}, 'admin') returning id`;
  await audit(`admin:${admin.email}`, "cadastrou_cliente", row.id);
  revalidatePath("/admin/clientes");
  return { ok: true, id: row.id };
}

export async function updateClientAdmin(id: string, input: { name: string; phone: string; admin_notes: string }): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Inválido." };
  const name = input.name.trim().replace(/\s+/g, " ").slice(0, 120);
  const phone = normalizePhone(input.phone);
  if (name.length < 2 || !phone) return { ok: false, error: "Confira nome e WhatsApp." };
  try {
    await sql`update clients set name = ${name}, phone = ${phone}, admin_notes = ${input.admin_notes.slice(0, 2000)}, updated_at = now()
              where id = ${id}`;
  } catch (err) {
    if (String(err).includes("clients_phone_key")) return { ok: false, error: "Outro cadastro já usa esse WhatsApp." };
    throw err;
  }
  await audit(`admin:${admin.email}`, "editou_cliente", id);
  revalidatePath(`/admin/clientes/${id}`);
  return { ok: true };
}

/** Gera um código novo de 4 dígitos para a cliente que esqueceu o dela. */
export async function resetClientPin(id: string): Promise<Result<{ pin: string }>> {
  const admin = await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Inválido." };
  let pin = "";
  do pin = String(randomInt(1000, 10000));
  while (isWeakPin(pin));
  await sql`update clients set pin_hash = ${await hashPin(pin)}, updated_at = now() where id = ${id}`;
  await sql`delete from login_attempts where key = (select 'cli:' || phone from clients where id = ${id})`;
  await audit(`admin:${admin.email}`, "novo_codigo", id);
  return { ok: true, pin };
}

export async function deleteClient(id: string, confirmName: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Inválido." };
  const [c] = await sql<{ name: string }[]>`select name from clients where id = ${id}`;
  if (!c) return { ok: false, error: "Cliente não encontrada." };
  if (confirmName.trim().toLowerCase() !== c.name.trim().toLowerCase())
    return { ok: false, error: "Digite o nome exatamente como no cadastro para confirmar." };
  const events = await sql<{ id: string }[]>`
    update appointments set status = 'cancelado', canceled_at = now(), canceled_by = 'admin'
    where client_id = ${id} and status = 'confirmado' and starts_at > now() returning id`;
  for (const e of events) await syncAppointment(e.id);
  await sql`delete from clients where id = ${id}`;
  await audit(`admin:${admin.email}`, "excluiu_cliente", null, `${id} (pedido LGPD ou limpeza)`);
  revalidatePath("/admin", "layout");
  redirect("/admin/clientes");
}

/** Ficha preenchida pela profissional no atendimento presencial (com aceite presencial do termo). */
export async function saveAnamneseAdmin(clientId: string, raw: unknown, consentGiven: boolean, levelRaw: Level = "podologia"): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(clientId)) return { ok: false, error: "Inválido." };
  const level: Level = levelRaw === "manicure" ? "manicure" : "podologia";
  const r = cleanAnamnese(raw, level);
  if (!r.ok) return { ok: false, error: "Faltam respostas.", fields: r.errors };
  const [has] = await sql`select 1 from consents where client_id = ${clientId} and term_version = ${TERM_VERSION}`;
  if (!has) {
    if (!consentGiven) return { ok: false, error: "Confirme que a cliente leu e aceitou o termo." };
    const s = await getSettings();
    const text = termPlainText(termVars(s));
    await sql`insert into consents (client_id, term_version, term_sha256, channel, recorded_by)
              values (${clientId}, ${TERM_VERSION}, ${sha256(text)}, 'presencial', ${admin.email})`;
  }
  await sql`insert into anamneses (client_id, data_enc, filled_by, status, reviewed_at, reviewed_by, level)
            values (${clientId}, ${encryptJson(r.data)}, 'admin', 'revisada', now(), ${admin.email}, ${level})`;
  await audit(`admin:${admin.email}`, "anamnese_preenchida", clientId);
  revalidatePath(`/admin/clientes/${clientId}`);
  return { ok: true };
}

export async function reviewAnamnese(anamneseId: string, notes: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!isUuid(anamneseId)) return { ok: false, error: "Inválido." };
  const clean = notes.trim().slice(0, 5000);
  const [a] = await sql<{ client_id: string }[]>`
    update anamneses set status = 'revisada', reviewed_at = now(), reviewed_by = ${admin.email},
      review_notes_enc = ${clean ? encryptJson(clean) : null}
    where id = ${anamneseId} returning client_id`;
  if (a) await audit(`admin:${admin.email}`, "revisou_anamnese", a.client_id, anamneseId);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

// ---------- Configurações ----------

export async function saveSettings(input: {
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
}): Promise<Result> {
  await requireAdmin();
  const wa = normalizePhone(input.whatsapp);
  const review = input.google_review_url.trim();
  if (review && !/^https:\/\/[^\s]+$/.test(review)) return { ok: false, error: "O link de avaliação precisa começar com https://" };
  if (!wa) return { ok: false, error: "Confira o WhatsApp do estúdio com DDD." };
  const n = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));
  await sql`update settings set
    studio_name = ${input.studio_name.trim().slice(0, 80) || "Estúdio de Podologia"},
    professional_name = ${input.professional_name.trim().slice(0, 80) || "Profissional"},
    address = ${input.address.trim().slice(0, 200)},
    whatsapp = ${wa},
    slot_step_min = ${n(input.slot_step_min, 5, 120)},
    min_notice_hours = ${n(input.min_notice_hours, 0, 168)},
    max_days_ahead = ${n(input.max_days_ahead, 1, 365)},
    cancel_limit_hours = ${n(input.cancel_limit_hours, 0, 168)},
    buffer_min = ${n(input.buffer_min, 0, 60)},
    google_review_url = ${review.slice(0, 500)},
    updated_at = now()
    where id = 1`;
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveService(input: {
  id?: string;
  name: string;
  description: string;
  duration_min: number;
  price: string; // "150,00"
  active: boolean;
  sort: number;
  kind: Level;
  is_addon: boolean;
  return_days?: number | null;
}): Promise<Result> {
  await requireAdmin();
  const name = input.name.trim().slice(0, 80);
  const rd = Math.round(Number(input.return_days) || 0);
  const returnDays = !input.is_addon && rd >= 1 && rd <= 365 ? rd : null;
  const kind: Level = input.kind === "manicure" ? "manicure" : "podologia";
  const isAddon = Boolean(input.is_addon);
  const duration = Math.round(Number(input.duration_min));
  const priceNum = Number(String(input.price).replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, ""));
  if (!name) return { ok: false, error: "Escreva o nome do serviço." };
  if (!(duration >= 1 && duration <= 480)) return { ok: false, error: "Duração entre 1 e 480 minutos." };
  if (!(priceNum >= 0)) return { ok: false, error: "Confira o preço." };
  const cents = Math.round(priceNum * 100);
  const sort = Math.round(Number(input.sort) || 0);
  if (input.id && isUuid(input.id)) {
    await sql`update services set name = ${name}, description = ${input.description.trim().slice(0, 300)},
      duration_min = ${duration}, price_cents = ${cents}, active = ${input.active}, sort = ${sort},
      kind = ${kind}, is_addon = ${isAddon}, return_days = ${returnDays} where id = ${input.id}`;
  } else {
    await sql`insert into services (name, description, duration_min, price_cents, active, sort, kind, is_addon, return_days)
      values (${name}, ${input.description.trim().slice(0, 300)}, ${duration}, ${cents}, ${input.active}, ${sort}, ${kind}, ${isAddon}, ${returnDays})`;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveWorkingHours(rows: { weekday: number; start: string; end: string }[]): Promise<Result> {
  await requireAdmin();
  const clean = rows.filter((r) => r.start && r.end);
  for (const r of clean) {
    if (!(r.weekday >= 0 && r.weekday <= 6) || !/^\d{2}:\d{2}$/.test(r.start) || !/^\d{2}:\d{2}$/.test(r.end) || r.end <= r.start)
      return { ok: false, error: "Confira os horários: o fim precisa ser depois do início." };
  }
  await sql.begin(async (tx) => {
    await tx`delete from working_hours`;
    for (const r of clean)
      await tx`insert into working_hours (weekday, start_time, end_time) values (${r.weekday}, ${r.start}, ${r.end})`;
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function googleTest(): Promise<Result<{ message: string }>> {
  await requireAdmin();
  const r = await testGoogle();
  if (!r.ok) return { ok: false, error: r.message };
  const s = await syncPending();
  return { ok: true, message: `${r.message} ${s.checked ? `${s.checked} item(ns) reenviado(s).` : ""}` };
}

export async function findClients(q: string) {
  await requireAdmin();
  const { searchClients } = await import("@/lib/data");
  const rows = await searchClients(q);
  return rows.slice(0, 8).map((r) => ({ id: r.id, name: r.name, phone: r.phone }));
}
