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
