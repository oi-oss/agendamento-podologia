import "server-only";
import { JWT } from "google-auth-library";
import { sql } from "./db";

// Sincronização com o Google Agenda da podóloga, via conta de serviço do Google Cloud.
// A podóloga compartilha a agenda dela com o e-mail da conta de serviço ("Fazer alterações nos eventos").
// - Cada agendamento/bloqueio criado no app vira evento no Google Agenda (só nome e serviço, sem dado de saúde).
// - Compromissos que ela marcar direto no Google Agenda (como "ocupado") somem dos horários livres do app.

const API = "https://www.googleapis.com/calendar/v3";
const APP_TAG = "podologia-app";

let client: JWT | null = null;

export function gcalConfigured(): boolean {
  return Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY && process.env.GOOGLE_CALENDAR_ID);
}

function auth(): JWT {
  if (!client) {
    client = new JWT({
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key: process.env.GOOGLE_PRIVATE_KEY!.replace(/\\n/g, "\n"),
      scopes: ["https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.readonly"],
    });
  }
  return client;
}

const calId = () => encodeURIComponent(process.env.GOOGLE_CALENDAR_ID!);

async function call<T>(path: string, init: { method?: string; body?: unknown; query?: Record<string, string> } = {}): Promise<T> {
  const { token } = await auth().getAccessToken();
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 204 || res.status === 410) return undefined as T; // 410: já apagado
  if (!res.ok) throw new Error(`Google Agenda ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

type GEvent = {
  id: string;
  status?: string;
  transparency?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  extendedProperties?: { private?: Record<string, string> };
};

const busyCache = new Map<string, { at: number; data: { start: Date; end: Date }[] }>();

/** Períodos ocupados no Google Agenda (ignora eventos criados pelo app e eventos marcados como "livre"). */
export async function getGoogleBusy(from: Date, to: Date): Promise<{ start: Date; end: Date }[]> {
  if (!gcalConfigured()) return [];
  const key = `${from.toISOString()}|${to.toISOString()}`;
  const hit = busyCache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.data;
  try {
    const out: { start: Date; end: Date }[] = [];
    let pageToken: string | undefined;
    do {
      const r = await call<{ items: GEvent[]; nextPageToken?: string }>(`/calendars/${calId()}/events`, {
        query: {
          timeMin: from.toISOString(),
          timeMax: to.toISOString(),
          singleEvents: "true",
          maxResults: "250",
          ...(pageToken ? { pageToken } : {}),
        },
      });
      for (const e of r.items ?? []) {
        if (e.status === "cancelled" || e.transparency === "transparent") continue;
        if (e.extendedProperties?.private?.source === APP_TAG) continue;
        const s = e.start?.dateTime ?? (e.start?.date ? `${e.start.date}T00:00:00-03:00` : null);
        const f = e.end?.dateTime ?? (e.end?.date ? `${e.end.date}T00:00:00-03:00` : null);
        if (s && f) out.push({ start: new Date(s), end: new Date(f) });
      }
      pageToken = r.nextPageToken;
    } while (pageToken);
    busyCache.set(key, { at: Date.now(), data: out });
    return out;
  } catch (err) {
    console.error("[gcal] erro ao ler agenda:", err);
    return []; // se o Google falhar, o app continua funcionando só com a agenda interna
  }
}

async function createEvent(e: { summary: string; description: string; start: Date; end: Date; ref: string }) {
  const r = await call<{ id: string }>(`/calendars/${calId()}/events`, {
    method: "POST",
    body: {
      summary: e.summary,
      description: e.description,
      start: { dateTime: e.start.toISOString(), timeZone: "America/Sao_Paulo" },
      end: { dateTime: e.end.toISOString(), timeZone: "America/Sao_Paulo" },
      extendedProperties: { private: { source: APP_TAG, ref: e.ref } },
      reminders: { useDefault: true },
    },
  });
  return r.id;
}

async function deleteEvent(id: string) {
  await call(`/calendars/${calId()}/events/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Garante que o Google Agenda reflita o agendamento (cria ou apaga o evento). */
export async function syncAppointment(appointmentId: string): Promise<void> {
  if (!gcalConfigured()) return;
  const [a] = await sql<
    { id: string; status: string; starts_at: Date; ends_at: Date; service_name: string; gcal_event_id: string | null; name: string; phone: string }[]
  >`select a.id, a.status, a.starts_at, a.ends_at, a.service_name, a.gcal_event_id, c.name, c.phone
    from appointments a join clients c on c.id = a.client_id where a.id = ${appointmentId}`;
  if (!a) return;
  try {
    if (a.status === "cancelado" && a.gcal_event_id) {
      await deleteEvent(a.gcal_event_id);
      await sql`update appointments set gcal_event_id = null where id = ${a.id}`;
    } else if (a.status !== "cancelado" && !a.gcal_event_id) {
      const id = await createEvent({
        summary: `${a.name} · ${a.service_name}`,
        description: `Agendado pelo app.\nWhatsApp: https://wa.me/${a.phone}`,
        start: a.starts_at,
        end: a.ends_at,
        ref: `appt:${a.id}`,
      });
      await sql`update appointments set gcal_event_id = ${id} where id = ${a.id}`;
    }
  } catch (err) {
    console.error("[gcal] erro ao sincronizar agendamento", a.id, err);
  }
}

/** Depois de remarcar: apaga o evento antigo e cria outro no horário novo. */
export async function resyncAppointment(appointmentId: string): Promise<void> {
  if (!gcalConfigured()) return;
  const [a] = await sql<{ gcal_event_id: string | null }[]>`select gcal_event_id from appointments where id = ${appointmentId}`;
  if (a?.gcal_event_id) {
    try {
      await deleteEvent(a.gcal_event_id);
    } catch (err) {
      console.error("[gcal] erro ao apagar evento remarcado", err);
    }
    await sql`update appointments set gcal_event_id = null where id = ${appointmentId}`;
  }
  await syncAppointment(appointmentId);
}

export async function syncBlockCreate(blockId: string): Promise<void> {
  if (!gcalConfigured()) return;
  const [b] = await sql<{ id: string; starts_at: Date; ends_at: Date; reason: string; gcal_event_id: string | null }[]>`
    select id, starts_at, ends_at, reason, gcal_event_id from blocks where id = ${blockId}`;
  if (!b || b.gcal_event_id) return;
  try {
    const id = await createEvent({
      summary: `Bloqueado${b.reason ? `: ${b.reason}` : ""}`,
      description: "Horário bloqueado no app de agendamento.",
      start: b.starts_at,
      end: b.ends_at,
      ref: `block:${b.id}`,
    });
    await sql`update blocks set gcal_event_id = ${id} where id = ${b.id}`;
  } catch (err) {
    console.error("[gcal] erro ao sincronizar bloqueio", b.id, err);
  }
}

export async function syncBlockDelete(gcalEventId: string | null): Promise<void> {
  if (!gcalConfigured() || !gcalEventId) return;
  try {
    await deleteEvent(gcalEventId);
  } catch (err) {
    console.error("[gcal] erro ao apagar bloqueio", err);
  }
}

/** Reenvia ao Google o que ficou pendente (ex.: Google fora do ar na hora). */
export async function syncPending(): Promise<{ checked: number }> {
  if (!gcalConfigured()) return { checked: 0 };
  const rows = await sql<{ id: string }[]>`
    select id from appointments
    where ends_at > now() and ((status <> 'cancelado' and gcal_event_id is null) or (status = 'cancelado' and gcal_event_id is not null))`;
  for (const r of rows) await syncAppointment(r.id);
  const blocks = await sql<{ id: string }[]>`select id from blocks where ends_at > now() and gcal_event_id is null`;
  for (const b of blocks) await syncBlockCreate(b.id);
  return { checked: rows.length + blocks.length };
}

/** Teste de conexão para a tela de configurações. */
export async function testGoogle(): Promise<{ ok: boolean; message: string }> {
  if (!gcalConfigured()) return { ok: false, message: "Google Agenda ainda não configurado." };
  try {
    const r = await call<{ summary: string }>(`/calendars/${calId()}`);
    return { ok: true, message: `Conectado à agenda "${r.summary}".` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}
