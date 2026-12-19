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
  duration_min int not null check (duration_min between 1 and 480),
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

-- Tipos de serviço, adicionais e ficha em dois níveis (manicure / podologia)

-- manicure: só pede a ficha curta; podologia: pede a ficha completa
alter table public.services add column kind text not null default 'podologia' check (kind in ('manicure', 'podologia'));
-- adicional: só pode ser escolhido junto com um serviço principal (ex.: francesinha)
alter table public.services add column is_addon boolean not null default false;

alter table public.anamneses add column level text not null default 'podologia' check (level in ('manicure', 'podologia'));

alter table public.appointments add column kind text not null default 'podologia' check (kind in ('manicure', 'podologia'));
-- serviços que compõem o horário: [{ "id": "...", "name": "...", "min": 60, "cents": 5000 }]
alter table public.appointments add column items jsonb not null default '[]'::jsonb;

-- Rotina do estúdio: intervalo entre clientes, pagamento, lembretes, retorno, avaliação,
-- lista de espera e avisos no celular da profissional.

alter table public.settings
  add column buffer_min int not null default 10 check (buffer_min between 0 and 60),
  add column google_review_url text not null default '';

alter table public.services
  add column return_days int check (return_days between 1 and 365);

alter table public.appointments
  add column payment_method text check (payment_method in ('pix', 'dinheiro', 'cartao', 'outro')),
  add column reminded_at timestamptz,
  add column review_asked_at timestamptz,
  add column rescheduled_at timestamptz;

-- Lista de espera: só nome e WhatsApp, sem dado de saúde.
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  name text not null check (length(name) between 2 and 120),
  phone text not null check (phone ~ '^55\d{10,11}$'),
  service_name text not null default '',
  created_at timestamptz not null default now(),
  contacted_at timestamptz,
  unique (day, phone)
);
create index waitlist_day_idx on public.waitlist (day);

-- Inscrições de notificação (Web Push) dos aparelhos da profissional.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  admin_email text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['waitlist', 'push_subscriptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- DADOS INICIAIS. Troque pelos reais no painel (Ajustes) ou edite aqui antes de rodar.
-- Valores em centavos: 5000 = R$ 50,00.

update public.settings set
  studio_name = 'Ana Paula Tomé Podologia & Manicure',
  professional_name = 'Ana Paula Tomé',
  address = 'Rua Claudeli, 260',
  whatsapp = '5511968524596',
  slot_step_min = 30,
  min_notice_hours = 2,
  max_days_ahead = 45,
  cancel_limit_hours = 12,
  buffer_min = 10,           -- minutos livres entre uma cliente e outra (higienização)
  google_review_url = ''     -- link de avaliação do Google, quando o perfil existir
where id = 1;

-- kind: 'manicure' pede só a ficha curta; 'podologia' pede a ficha completa.
-- is_addon: adicional, escolhido junto com um serviço principal.
-- return_days: retorno sugerido (exemplo, ajuste no painel). Vazio = sem retorno.
insert into public.services (name, description, duration_min, price_cents, kind, is_addon, sort, return_days) values
  ('Pé', 'Cutilagem, lixamento e esmaltação dos pés.', 60, 5000, 'manicure', false, 1, 30),
  ('Mão', 'Cutilagem, lixamento e esmaltação das mãos.', 60, 4000, 'manicure', false, 2, 15),
  ('Pé e mão', 'Pé e mão no mesmo horário.', 150, 7500, 'manicure', false, 3, 15),
  ('Spa dos pés com massagem', 'Escalda-pés, esfoliação, hidratação e massagem relaxante.', 30, 6000, 'manicure', false, 4, null),
  ('Unha encravada', 'Tratamento da unha encravada, com orientação de cuidados em casa.', 30, 8000, 'podologia', false, 5, 15),
  ('Colocação de órtese', 'Órtese para corrigir a curvatura da unha.', 15, 7000, 'podologia', false, 6, 30),
  ('Francesinha', 'Acabamento francês na esmaltação.', 10, 500, 'manicure', true, 10, null),
  ('Tratamento de alta frequência', 'Para micose e verruga plantar.', 10, 1500, 'podologia', true, 11, null),
  ('Jato de plasma para micose', 'Aplicação no local da micose.', 5, 2500, 'podologia', true, 12, null);

-- Terça a sábado: 9h30–18h30, almoço travado das 12h às 12h30 (ajuste no painel)
insert into public.working_hours (weekday, start_time, end_time)
select d, t.s, t.e
from unnest(array[2,3,4,5,6]) as d,
     (values ('09:30'::time, '12:00'::time), ('12:30'::time, '18:30'::time)) as t(s, e);
