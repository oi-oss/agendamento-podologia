-- COLE TUDO ISTO NO SUPABASE: SQL Editor > New query > Run. Roda uma vez só, num projeto novo.
create schema if not exists extensions;

-- Estúdio de podologia: schema inicial
-- Todos os dados são acessados só pelo servidor do app (conexão Postgres direta).
-- RLS ligado em todas as tabelas, sem policies: a chave pública (anon) do Supabase não lê nada.

create extension if not exists unaccent with schema extensions;

-- busca de nomes sem acento e sem diferenciar maiúsculas
create or replace function public.unaccent_lower(text) returns text
language sql immutable parallel safe set search_path = '' as $$ select lower(extensions.unaccent($1)) $$;

-- Configurações gerais (uma linha só)
create table public.settings (
  id int primary key default 1 check (id = 1),
  studio_name text not null default 'Estúdio de Podologia',
  professional_name text not null default 'Podóloga',
  address text not null default '',
  whatsapp text not null default '',           -- só dígitos, com DDI: 5511999999999
  slot_step_min int not null default 30 check (slot_step_min between 5 and 120),
  min_notice_hours int not null default 2 check (min_notice_hours between 0 and 168),
  max_days_ahead int not null default 45 check (max_days_ahead between 1 and 365),
  cancel_limit_hours int not null default 12 check (cancel_limit_hours between 0 and 168),
  updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  duration_min int not null check (duration_min between 5 and 480),
  price_cents int not null default 0 check (price_cents >= 0),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- Horário de atendimento. weekday: 0 = domingo ... 6 = sábado. Vários intervalos por dia (ex.: manhã e tarde).
create table public.working_hours (
  id uuid primary key default gen_random_uuid(),
  weekday int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,                  -- só dígitos, com DDI 55
  pin_hash text,                               -- código de acesso da cliente (scrypt)
  failed_attempts int not null default 0,
  locked_until timestamptz,
  admin_notes text not null default '',        -- observações administrativas (sem dado de saúde)
  created_by text not null default 'cliente',  -- 'cliente' | 'admin'
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_name_idx on public.clients (lower(name));

-- Registro do aceite do termo (LGPD art. 11, I: consentimento específico para dado de saúde)
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  term_version text not null,
  term_sha256 text not null,                   -- hash do texto exato que foi aceito
  accepted_at timestamptz not null default now(),
  channel text not null default 'online',      -- 'online' | 'presencial'
  ip text,
  user_agent text,
  recorded_by text                             -- e-mail da admin quando presencial
);
create index consents_client_idx on public.consents (client_id, accepted_at desc);

-- Ficha de anamnese. Cada envio gera uma versão nova (histórico preservado).
-- O conteúdo fica criptografado (AES-256-GCM) com a chave DATA_ENCRYPTION_KEY do app.
create table public.anamneses (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  data_enc text not null,
  filled_by text not null default 'cliente',   -- 'cliente' | 'admin'
  status text not null default 'pendente' check (status in ('pendente', 'revisada')),
  reviewed_at timestamptz,
  reviewed_by text,
  review_notes_enc text,
  created_at timestamptz not null default now()
);
create index anamneses_client_idx on public.anamneses (client_id, created_at desc);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  service_name text not null,                  -- cópia no momento do agendamento
  price_cents int not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmado'
    check (status in ('confirmado', 'concluido', 'faltou', 'cancelado')),
  created_by text not null default 'cliente',
  canceled_at timestamptz,
  canceled_by text,
  cancel_reason text,
  notes_enc text,                              -- anotações do atendimento (criptografado)
  gcal_event_id text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- impede dois atendimentos ativos no mesmo horário
  constraint appointments_no_overlap exclude using gist (
    tstzrange(starts_at, ends_at) with &&
  ) where (status <> 'cancelado')
);
create index appointments_starts_idx on public.appointments (starts_at);
create index appointments_client_idx on public.appointments (client_id, starts_at desc);

-- Horários bloqueados pela podóloga (folga, compromisso, almoço fora do padrão...)
create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '',
  gcal_event_id text,
  created_by text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index blocks_starts_idx on public.blocks (starts_at);

-- Quem viu ou mexeu em dado sensível
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  client_id uuid,
  detail text
);
create index audit_client_idx on public.audit_log (client_id, at desc);

-- Tentativas de login (limite contra força bruta)
create table public.login_attempts (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  key text not null,
  success boolean not null
);
create index login_attempts_key_idx on public.login_attempts (key, at desc);

-- Fechar tudo para as chaves públicas do Supabase
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

insert into public.settings (id) values (1) on conflict do nothing;

-- DADOS DE EXEMPLO. Troque pelos reais no painel (Configurações) ou edite aqui antes de rodar.
-- Valores em centavos: 15000 = R$ 150,00.

update public.settings set
  studio_name = 'Estúdio de Podologia',
  professional_name = 'Nome da Podóloga',
  address = 'Rua Exemplo, 123, sala 4, São Paulo, SP',
  whatsapp = '5511900000000',
  slot_step_min = 30,
  min_notice_hours = 2,
  max_days_ahead = 45,
  cancel_limit_hours = 12
where id = 1;

insert into public.services (name, description, duration_min, price_cents, sort) values
  ('Podologia completa', 'Corte técnico, desbaste de calos e calosidades, limpeza e hidratação.', 60, 15000, 1),
  ('Unha encravada', 'Tratamento da unha encravada, com orientação de cuidados em casa.', 45, 12000, 2),
  ('Avaliação podológica', 'Primeira consulta para entender a queixa e montar o tratamento.', 30, 8000, 3),
  ('Spa dos pés', 'Esfoliação, hidratação profunda e massagem relaxante.', 50, 13000, 4),
  ('Retorno', 'Acompanhamento de tratamento em andamento.', 30, 0, 5);

-- Terça a sexta: 9h–12h e 13h–18h. Sábado: 9h–13h.
insert into public.working_hours (weekday, start_time, end_time)
select d, t.s, t.e
from unnest(array[2,3,4,5]) as d,
     (values ('09:00'::time, '12:00'::time), ('13:00'::time, '18:00'::time)) as t(s, e);
insert into public.working_hours (weekday, start_time, end_time) values (6, '09:00', '13:00');
