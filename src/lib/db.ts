import "server-only";
import postgres from "postgres";

// Conexão direta com o Postgres do Supabase.
// Em produção (Vercel), use a URL do "Transaction pooler" (porta 6543) do projeto em São Paulo.
declare global {
  var __sql: postgres.Sql | undefined;
}

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada");
  return postgres(url, {
    prepare: false, // obrigatório com o pooler em modo transação
    max: process.env.NODE_ENV === "production" ? 3 : 5,
    idle_timeout: 20,
    types: {
      // bigint como number
      bigint: postgres.BigInt,
    },
  });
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
