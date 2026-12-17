"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { encryptJson, hashPin, sha256, verifyPin } from "@/lib/crypto";
import {
  audit,
  endClientSession,
  getClientId,
  recordAttempt,
  requestMeta,
  startClientSession,
  tooManyAttempts,
} from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import {
  getAvailability,
  getClient,
  getSettings,
  resolveBooking,
  hasCurrentConsent,
  isSlotAvailable,
  isUuid,
  latestAnamnese,
} from "@/lib/data";
import { cleanAnamnese, levelCovers, type Level } from "@/content/anamnese";
import { TERM_VERSION, termPlainText, termVars } from "@/content/termo";
import { isDateISO, zonedToUtc } from "@/lib/time";
import { syncAppointment } from "@/lib/gcal";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; fields?: Record<string, string> };

const PIN_RE = /^\d{4}$/;

/** Horários livres de um serviço (usado no passo "dia e horário"). */
export async function availabilityAction(serviceId: string, addonIds: string[] = []) {
  if (!isUuid(serviceId)) return { days: [] };
  return getAvailability(serviceId, Array.isArray(addonIds) ? addonIds : []);
}

/** Estado da cliente logada, para o fluxo de agendamento pular passos já feitos. */
export async function whoAmI() {
  const id = await getClientId();
  if (!id) return null;
  const c = await getClient(id);
  if (!c) return null;
  const [consent, anamnese] = await Promise.all([hasCurrentConsent(id), latestAnamnese(id)]);
  return { name: c.name, phone: c.phone, consent, anamneseLevel: anamnese?.level ?? null, anamnese: anamnese?.data ?? null };
}

/** Passo 1 da identificação: descobre se o WhatsApp já tem cadastro. */
export async function checkPhone(phoneRaw: string): Promise<Result<{ exists: boolean; phone: string }>> {
  const phone = normalizePhone(phoneRaw);
  if (!phone) return { ok: false, error: "Confira o número do WhatsApp com DDD." };
  const [row] = await sql`select pin_hash is not null as has_pin from clients where phone = ${phone}`;
  // cadastro feito pela profissional sem código: a cliente cria o código no primeiro acesso
  return { ok: true, exists: Boolean(row?.has_pin), phone };
}

/** Login com WhatsApp + código de 4 dígitos. */
export async function loginClient(phoneRaw: string, pin: string): Promise<Result> {
  const phone = normalizePhone(phoneRaw);
  if (!phone || !PIN_RE.test(pin)) return { ok: false, error: "WhatsApp ou senha inválida." };
  const key = `cli:${phone}`;
  if (await tooManyAttempts(key))
    return { ok: false, error: "Muitas tentativas. Espere 15 minutos ou fale com o estúdio pelo WhatsApp." };
  const [c] = await sql<{ id: string; pin_hash: string | null }[]>`select id, pin_hash from clients where phone = ${phone}`;
  const ok = c ? await verifyPin(pin, c.pin_hash) : false;
  await recordAttempt(key, ok);
  if (!c || !ok) return { ok: false, error: "Senha incorreta. Esqueceu? Peça uma nova ao estúdio pelo WhatsApp." };
  await startClientSession(c.id);
  return { ok: true };
}


/** Primeiro acesso: cria o cadastro (ou completa um cadastro feito pela profissional) e já entra. */
export async function registerClient(input: { name: string; phone: string; pin: string }): Promise<Result> {
  const name = input.name.trim().replace(/\s+/g, " ").slice(0, 120);
  const phone = normalizePhone(input.phone);
  const fields: Record<string, string> = {};
  if (name.length < 3 || !name.includes(" ")) fields.name = "Escreva nome e sobrenome.";
  if (!phone) fields.phone = "Confira o número com DDD.";
  if (!PIN_RE.test(input.pin)) fields.pin = "A senha precisa ter 4 números.";
  if (Object.keys(fields).length) return { ok: false, error: "Confira os campos.", fields };

  const key = `reg:${phone}`;
  if (await tooManyAttempts(key)) return { ok: false, error: "Muitas tentativas. Tente de novo em 15 minutos." };

  const pinHash = await hashPin(input.pin);
  const [existing] = await sql<{ id: string; pin_hash: string | null }[]>`select id, pin_hash from clients where phone = ${phone}`;
  let id: string;
  if (existing?.pin_hash) {
    await recordAttempt(key, false);
    return { ok: false, error: "Este WhatsApp já tem cadastro. Entre com sua senha." };
  } else if (existing) {
    // cadastro criado pela profissional: a cliente define o próprio código; mantém o nome que ela digitou
    await sql`update clients set pin_hash = ${pinHash}, name = ${name}, updated_at = now() where id = ${existing.id}`;
    id = existing.id;
  } else {
    const [row] = await sql<{ id: string }[]>`
      insert into clients (name, phone, pin_hash) values (${name}, ${phone!}, ${pinHash}) returning id`;
    id = row.id;
  }
  await startClientSession(id);
  return { ok: true };
}

/** Registra o aceite do termo (data, hora, IP, navegador e hash do texto aceito). */
export async function acceptTerm(accepted: boolean): Promise<Result> {
  const id = await getClientId();
  if (!id) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  if (!accepted) return { ok: false, error: "Para seguir, marque que leu e aceita o termo." };
  const s = await getSettings();
  const text = termPlainText(termVars(s));
  const { ip, userAgent } = await requestMeta();
  await sql`insert into consents (client_id, term_version, term_sha256, channel, ip, user_agent)
            values (${id}, ${TERM_VERSION}, ${sha256(text)}, 'online', ${ip}, ${userAgent})`;
  await audit(`cliente:${id}`, "aceite_termo", id, TERM_VERSION);
  return { ok: true };
}

/** Salva a ficha de anamnese (nova versão, pendente de revisão da podóloga). */
export async function saveAnamnese(raw: unknown, levelRaw: Level = "podologia"): Promise<Result> {
  const level: Level = levelRaw === "manicure" ? "manicure" : "podologia";
  const id = await getClientId();
  if (!id) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  if (!(await hasCurrentConsent(id))) return { ok: false, error: "Aceite o termo antes de preencher a ficha." };
  const r = cleanAnamnese(raw, level);
  if (!r.ok) return { ok: false, error: `Falta${Object.keys(r.errors).length > 1 ? "m" : ""} ${Object.keys(r.errors).length} resposta${Object.keys(r.errors).length > 1 ? "s" : ""}, marcada${Object.keys(r.errors).length > 1 ? "s" : ""} em vermelho.`, fields: r.errors };
  await sql`insert into anamneses (client_id, data_enc, filled_by, level) values (${id}, ${encryptJson(r.data)}, 'cliente', ${level})`;
  await audit(`cliente:${id}`, "anamnese_enviada", id);
  revalidatePath("/minha-conta");
  return { ok: true };
}

/** Cria o agendamento. Revalida tudo no servidor: termo, ficha, horário livre. */
export async function bookAppointment(input: { serviceId: string; addonIds?: string[]; date: string; time: string }): Promise<
  Result<{ appointmentId: string }>
> {
  const id = await getClientId();
  if (!id) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  if (!(await hasCurrentConsent(id))) return { ok: false, error: "Aceite o termo para agendar." };
  if (!isUuid(input.serviceId) || !isDateISO(input.date) || !/^\d{2}:\d{2}$/.test(input.time))
    return { ok: false, error: "Dados inválidos." };
  const addonIds = Array.isArray(input.addonIds) ? input.addonIds : [];
  const booking = await resolveBooking(input.serviceId, addonIds);
  if (!booking) return { ok: false, error: "Serviço indisponível." };
  const an = await latestAnamnese(id);
  if (!levelCovers(an?.level, booking.kind)) return { ok: false, error: "Preencha a ficha antes de agendar." };

  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from appointments where client_id = ${id} and status = 'confirmado' and starts_at > now()`;
  if (n >= 3) return { ok: false, error: "Você já tem 3 horários marcados. Para marcar mais, fale com o estúdio." };

  const startsAt = zonedToUtc(input.date, input.time);
  const endsAt = new Date(startsAt.getTime() + booking.minutes * 60_000);

  try {
    const apptId = await sql.begin(async (tx) => {
      // uma reserva por vez, para dois cliques no mesmo horário não passarem juntos
      await tx`select pg_advisory_xact_lock(7300001)`;
      if (!(await isSlotAvailable(booking.main.id, addonIds, input.date, input.time))) return null;
      const [row] = await tx<{ id: string }[]>`
        insert into appointments (client_id, service_id, service_name, price_cents, starts_at, ends_at, created_by, kind, items)
        values (${id}, ${booking.main.id}, ${booking.name}, ${booking.cents}, ${startsAt}, ${endsAt}, 'cliente', ${booking.kind}, ${sql.json(booking.items)})
        returning id`;
      return row.id;
    });
    if (!apptId) return { ok: false, error: "Esse horário acabou de ser ocupado. Escolha outro, por favor." };
    after(() => syncAppointment(apptId));
    revalidatePath("/minha-conta");
    return { ok: true, appointmentId: apptId };
  } catch (err) {
    if (String(err).includes("appointments_no_overlap"))
      return { ok: false, error: "Esse horário acabou de ser ocupado. Escolha outro, por favor." };
    throw err;
  }
}

export async function cancelMyAppointment(appointmentId: string): Promise<Result> {
  const id = await getClientId();
  if (!id) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  if (!isUuid(appointmentId)) return { ok: false, error: "Agendamento não encontrado." };
  const s = await getSettings();
  const [a] = await sql<{ starts_at: Date; status: string }[]>`
    select starts_at, status from appointments where id = ${appointmentId} and client_id = ${id}`;
  if (!a || a.status !== "confirmado") return { ok: false, error: "Agendamento não encontrado." };
  if (a.starts_at.getTime() - Date.now() < s.cancel_limit_hours * 3600_000)
    return {
      ok: false,
      error: `Cancelamentos pelo app só até ${s.cancel_limit_hours}h antes. Fale com o estúdio pelo WhatsApp.`,
    };
  await sql`update appointments set status = 'cancelado', canceled_at = now(), canceled_by = 'cliente'
            where id = ${appointmentId} and client_id = ${id}`;
  after(() => syncAppointment(appointmentId));
  revalidatePath("/minha-conta");
  return { ok: true };
}

export async function logoutClient() {
  await endClientSession();
  redirect("/");
}
