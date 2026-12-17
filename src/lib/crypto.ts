import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

function key(): Buffer {
  const raw = process.env.DATA_ENCRYPTION_KEY;
  if (!raw) throw new Error("DATA_ENCRYPTION_KEY não configurada");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("DATA_ENCRYPTION_KEY precisa ter 32 bytes em base64");
  return k;
}

/** Criptografa um objeto JSON com AES-256-GCM. Formato: v1.iv.tag.dados (base64url). */
export function encryptJson(value: unknown): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

export function decryptJson<T>(payload: string): T {
  const [v, iv, tag, ct] = payload.split(".");
  if (v !== "v1") throw new Error("formato de dado criptografado desconhecido");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  const pt = Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]);
  return JSON.parse(pt.toString("utf8")) as T;
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await scryptAsync(pin, salt, 32);
  return `s1.${salt.toString("base64url")}.${h.toString("base64url")}`;
}

export async function verifyPin(pin: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const [v, salt, hash] = stored.split(".");
  if (v !== "s1") return false;
  const h = await scryptAsync(pin, Buffer.from(salt, "base64url"), 32);
  const expected = Buffer.from(hash, "base64url");
  return expected.length === h.length && timingSafeEqual(expected, h);
}

export function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
