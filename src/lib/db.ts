import "server-only";
import postgres from "postgres";

// Conexão com o Postgres do Supabase.
// Em produção (Vercel) a URL é a do pooler do projeto em São Paulo. Se vier a porta 6543 (modo transação),
// trocamos para 5432 (modo sessão): no modo transação, consultas em paralelo na mesma conexão travavam o pooler.
declare global {
  var __sql: postgres.Sql | undefined;
}

function create() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL não configurada");
  return postgres(sessionMode(raw), {
    prepare: false,
    max: process.env.NODE_ENV === "production" ? 3 : 5,
    idle_timeout: 20,
    connect_timeout: 10,
    types: {
      // bigint como number
      bigint: postgres.BigInt,
    },
  });
}

function sessionMode(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname.endsWith(".pooler.supabase.com") && u.port === "6543") u.port = "5432";
    return u.toString();
  } catch {
    return url;
  }
}

function get(): postgres.Sql {
  return globalThis.__sql ?? (globalThis.__sql = create());
}

// Conecta só no primeiro uso. Assim o build (que importa as rotas) não precisa das variáveis do banco.
export const sql = new Proxy(function () {} as unknown as postgres.Sql, {
  apply(_target, _this, args: unknown[]) {
    return (get() as unknown as (...a: unknown[]) => unknown)(...args);
  },
  get(_target, prop) {
    const real = get() as unknown as Record<PropertyKey, unknown>;
    const value = real[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(real) : value;
  },
}) as postgres.Sql;
