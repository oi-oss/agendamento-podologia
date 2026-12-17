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

export const sql: postgres.Sql = globalThis.__sql ?? (globalThis.__sql = create());
