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
