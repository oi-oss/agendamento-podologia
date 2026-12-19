import "server-only";
import webpush from "web-push";
import { sql } from "./db";

/**
 * Avisos no celular da profissional (Web Push). Grátis: o navegador entrega pelo serviço do próprio
 * Google/Apple/Mozilla. No iPhone só funciona com o painel instalado na tela inicial (iOS 16.4+).
 * Nunca mandar dado de saúde no aviso: só nome, dia, hora e serviço.
 */
export function pushConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export function vapidPublicKey(): string {
  return process.env.VAPID_PUBLIC_KEY ?? "";
}

let ready = false;
function setup() {
  if (ready) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:avisos@example.com",
    process.env.VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  ready = true;
}

export type PushMessage = { title: string; body: string; url: string; tag?: string };

export async function notifyAdmins(msg: PushMessage): Promise<{ sent: number; removed: number }> {
  if (!pushConfigured()) return { sent: 0, removed: 0 };
  setup();
  const subs = await sql<{ id: string; endpoint: string; p256dh: string; auth: string }[]>`
    select id, endpoint, p256dh, auth from push_subscriptions`;
  let sent = 0;
  let removed = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(msg),
          { TTL: 60 * 60 * 12, urgency: "high" },
        );
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await sql`delete from push_subscriptions where id = ${s.id}`;
          removed++;
        } else {
          console.error("[push] falha ao enviar", code ?? err);
        }
      }
    }),
  );
  return { sent, removed };
}
