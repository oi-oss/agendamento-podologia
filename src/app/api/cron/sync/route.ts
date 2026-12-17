import { syncPending } from "@/lib/gcal";

// Chamado pela Vercel Cron (vercel.json) para reenviar ao Google Agenda o que tiver falhado.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }
  const r = await syncPending();
  return Response.json(r);
}
