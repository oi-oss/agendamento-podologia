import { sql } from "@/lib/db";
import { getSettings, isUuid } from "@/lib/data";
import { getClientId } from "@/lib/session";

// Arquivo .ics para a cliente salvar o horário na agenda do celular (iPhone abre direto no Calendário).
export const dynamic = "force-dynamic";

const ics = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

export async function GET(_req: Request, ctx: RouteContext<"/api/agenda/[id]">) {
  const { id } = await ctx.params;
  const clientId = await getClientId();
  if (!clientId || !isUuid(id)) return new Response("Entre na sua conta para baixar.", { status: 401 });
  const [a] = await sql<{ starts_at: Date; ends_at: Date; service_name: string; status: string }[]>`
    select starts_at, ends_at, service_name, status from appointments where id = ${id} and client_id = ${clientId}`;
  if (!a || a.status === "cancelado") return new Response("Horário não encontrado.", { status: 404 });
  const s = await getSettings();
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ana Paula Tome//Agendamento//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${id}@agendamento`,
    `DTSTAMP:${ics(new Date())}`,
    `DTSTART:${ics(a.starts_at)}`,
    `DTEND:${ics(a.ends_at)}`,
    `SUMMARY:${esc(`${a.service_name} · ${s.studio_name}`)}`,
    s.address ? `LOCATION:${esc(s.address)}` : "",
    `DESCRIPTION:${esc(`Pagamento no estúdio. Dúvidas: https://wa.me/${s.whatsapp}`)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    "DESCRIPTION:Seu horário é daqui a 2 horas",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="horario.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
