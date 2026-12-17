import "server-only";
import { cookies, headers } from "next/headers";
import { sealData, unsealData } from "iron-session";
import { redirect } from "next/navigation";
import { sql } from "./db";

const ADMIN_COOKIE = "pod_admin";
const CLIENT_COOKIE = "pod_cliente";
const ADMIN_TTL = 60 * 60 * 12; // 12 horas
const CLIENT_TTL = 60 * 60 * 24 * 14; // 14 dias

function password() {
  const p = process.env.SESSION_SECRET;
  if (!p || p.length < 32) throw new Error("SESSION_SECRET precisa ter pelo menos 32 caracteres");
  return p;
}

type AdminSession = { email: string; userId: string };
type ClientSession = { clientId: string };

async function setCookie(name: string, data: object, ttl: number) {
  const sealed = await sealData(data, { password: password(), ttl });
  (await cookies()).set(name, sealed, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ttl,
  });
}

async function readCookie<T>(name: string): Promise<T | null> {
  const raw = (await cookies()).get(name)?.value;
  if (!raw) return null;
  try {
    const data = await unsealData<T>(raw, { password: password() });
    return data && Object.keys(data).length ? data : null;
  } catch {
    return null;
  }
}

export async function startAdminSession(s: AdminSession) {
  await setCookie(ADMIN_COOKIE, s, ADMIN_TTL);
}
export async function getAdmin(): Promise<AdminSession | null> {
  const s = await readCookie<AdminSession>(ADMIN_COOKIE);
  if (!s || !isAdminEmail(s.email)) return null;
  return s;
}
export async function requireAdmin(): Promise<AdminSession> {
  const s = await getAdmin();
  if (!s) redirect("/admin/login");
  return s;
}
export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function startClientSession(clientId: string) {
  await setCookie(CLIENT_COOKIE, { clientId } satisfies ClientSession, CLIENT_TTL);
}
export async function getClientId(): Promise<string | null> {
  const s = await readCookie<ClientSession>(CLIENT_COOKIE);
  if (!s?.clientId) return null;
  const [row] = await sql`select id from clients where id = ${s.clientId}`;
  return row ? s.clientId : null;
}
export async function endClientSession() {
  (await cookies()).delete(CLIENT_COOKIE);
}

export function isAdminEmail(email: string): boolean {
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

export async function requestMeta() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 300) ?? null };
}

/** Limite de tentativas: 5 falhas em 15 minutos por chave. */
export async function tooManyAttempts(key: string): Promise<boolean> {
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from login_attempts
    where key = ${key} and success = false and at > now() - interval '15 minutes'`;
  return n >= 5;
}
export async function recordAttempt(key: string, success: boolean) {
  await sql`insert into login_attempts (key, success) values (${key}, ${success})`;
  if (success) await sql`delete from login_attempts where key = ${key} and success = false`;
}

export async function audit(actor: string, action: string, clientId: string | null, detail?: string) {
  await sql`insert into audit_log (actor, action, client_id, detail) values (${actor}, ${action}, ${clientId}, ${detail ?? null})`;
}
