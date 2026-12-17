-- DADOS INICIAIS. Troque pelos reais no painel (Ajustes) ou edite aqui antes de rodar.
-- Valores em centavos: 5000 = R$ 50,00.

update public.settings set
  studio_name = 'Paula Tomé Manicure & Podologia',
  professional_name = 'Paula Tomé',
  address = '',
  whatsapp = '5511968524596',
  slot_step_min = 30,
  min_notice_hours = 2,
  max_days_ahead = 45,
  cancel_limit_hours = 12
where id = 1;

-- kind: 'manicure' pede só a ficha curta; 'podologia' pede a ficha completa.
-- is_addon: adicional, escolhido junto com um serviço principal.
insert into public.services (name, description, duration_min, price_cents, kind, is_addon, sort) values
  ('Pé', 'Cutilagem, lixamento e esmaltação dos pés.', 60, 5000, 'manicure', false, 1),
  ('Mão', 'Cutilagem, lixamento e esmaltação das mãos.', 60, 4000, 'manicure', false, 2),
  ('Pé e mão', 'Pé e mão no mesmo horário.', 150, 7500, 'manicure', false, 3),
  ('Spa dos pés com massagem', 'Escalda-pés, esfoliação, hidratação e massagem relaxante.', 30, 6000, 'manicure', false, 4),
  ('Unha encravada', 'Tratamento da unha encravada, com orientação de cuidados em casa.', 30, 8000, 'podologia', false, 5),
  ('Colocação de órtese', 'Órtese para corrigir a curvatura da unha.', 15, 7000, 'podologia', false, 6),
  ('Francesinha', 'Acabamento francês na esmaltação.', 10, 500, 'manicure', true, 10),
  ('Tratamento de alta frequência', 'Para micose e verruga plantar.', 10, 1500, 'podologia', true, 11),
  ('Jato de plasma para micose', 'Aplicação no local da micose.', 5, 2500, 'podologia', true, 12);

-- Terça a sexta: 9h–12h e 13h–18h. Sábado: 9h–13h. (exemplo, ajuste no painel)
insert into public.working_hours (weekday, start_time, end_time)
select d, t.s, t.e
from unnest(array[2,3,4,5]) as d,
     (values ('09:00'::time, '12:00'::time), ('13:00'::time, '18:00'::time)) as t(s, e);
insert into public.working_hours (weekday, start_time, end_time) values (6, '09:00', '13:00');
