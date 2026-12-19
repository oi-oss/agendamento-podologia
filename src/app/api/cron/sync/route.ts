import { sql } from "@/lib/db";
import { syncPending } from "@/lib/gcal";

// Chamado 1x por dia pela Vercel Cron (vercel.json). Grátis.
// 1. Mantém o banco acordado: o Supabase gratuito pausa o projeto após 7 dias sem acesso.
// 2. Limpa dados que não precisam ficar guardados (tentativas de login, lista de espera de dias passados).
// 3. Reenvia ao Google Agenda o que tiver falhado.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }
  await sql`select 1`;
  const [att] = await sql<{ n: number }[]>`with d as (delete from login_attempts where at < now() - interval '2 days' returning 1) select count(*)::int as n from d`;
  const [wl] = await sql<{ n: number }[]>`with d as (delete from waitlist where day < current_date returning 1) select count(*)::int as n from d`;
  const g = await syncPending();
  return Response.json({ ok: true, cleaned: { login_attempts: att.n, waitlist: wl.n }, google: g });
}
