import "server-only";
import postgres from "postgres";

// Conexão com o Postgres do Supabase.
// Em produção (Vercel) a URL é a do "Transaction pooler" (porta 6543) do projeto em São Paulo.
// max_pipeline: 1 = uma consulta por vez em cada conexão. Consultas empilhadas na mesma conexão travavam o pooler.
declare global {
  var __sql: postgres.Sql | undefined;
}

function create() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL não configurada");
  return postgres(raw, {
    prepare: false, // obrigatório com o pooler em modo transação
    max_pipeline: 1,
    max: process.env.NODE_ENV === "production" ? 3 : 5,
    idle_timeout: 20,
    connect_timeout: 10,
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
