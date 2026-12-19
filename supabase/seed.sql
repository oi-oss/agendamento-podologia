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
