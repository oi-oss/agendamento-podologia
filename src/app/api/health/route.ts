// Diagnóstico do deploy: mostra a versão no ar e QUAIS variáveis existem (nunca os valores).
const NAMES = [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "ADMIN_EMAILS",
  "SESSION_SECRET",
  "DATA_ENCRYPTION_KEY",
  "CRON_SECRET",
  "APP_URL",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
] as const;

export const dynamic = "force-dynamic";

export function GET() {
  const env = Object.fromEntries(NAMES.map((n) => [n, Boolean(process.env[n]?.trim())]));
  return Response.json({ commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null, env });
}
