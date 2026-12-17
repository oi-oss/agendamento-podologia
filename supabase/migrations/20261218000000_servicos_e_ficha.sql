-- Tipos de serviço, adicionais e ficha em dois níveis (manicure / podologia)

-- manicure: só pede a ficha curta; podologia: pede a ficha completa
alter table public.services add column kind text not null default 'podologia' check (kind in ('manicure', 'podologia'));
-- adicional: só pode ser escolhido junto com um serviço principal (ex.: francesinha)
alter table public.services add column is_addon boolean not null default false;

alter table public.anamneses add column level text not null default 'podologia' check (level in ('manicure', 'podologia'));

alter table public.appointments add column kind text not null default 'podologia' check (kind in ('manicure', 'podologia'));
-- serviços que compõem o horário: [{ "id": "...", "name": "...", "min": 60, "cents": 5000 }]
alter table public.appointments add column items jsonb not null default '[]'::jsonb;
