# Agendamento online · Estúdio de Podologia

App para as clientes agendarem sozinhas e para a podóloga cuidar da agenda e das fichas.
Next.js 16 (Vercel) + Supabase Postgres e Auth (região São Paulo) + Google Agenda.

## O que tem

**Cliente** (celular primeiro)
- Página inicial com serviços e preços.
- Agendamento em 4 passos: serviço → dia e horário (só os livres) → nome, WhatsApp e código de 4 números → confirmar.
- Primeira vez: termo de consentimento obrigatório (aceite registrado com data, hora, IP, navegador, versão e hash do texto) e depois a ficha de anamnese. Sem as duas coisas o servidor recusa o agendamento.
- "Meus horários": próximos, histórico, cancelar (até X horas antes), atualizar ficha, sair.

**Podóloga** (`/admin`, login por e-mail e senha no Supabase Auth)
- Agenda do dia com alertas de saúde em vermelho em cada horário, selo de "primeira vez" e "ficha para revisar".
- Marcar atendida / faltou, cancelar com motivo, bloquear horário (ou o dia inteiro), encaixar cliente.
- Clientes: busca por nome (sem acento) ou WhatsApp, cadastro, ficha com histórico de versões, revisão com notas, anotação por atendimento, gerar novo código de acesso, excluir todos os dados (pedido LGPD).
- Ajustes: serviços, preços e durações, horário de atendimento por dia, regras da agenda, dados do estúdio, teste do Google Agenda.

## Onde editar

| O quê | Onde |
|---|---|
| Serviços, preços, durações, horários, WhatsApp, endereço | Painel › Ajustes (fica no banco) |
| Dados de exemplo iniciais | `supabase/seed.sql` |
| Texto do termo | `src/content/termo.ts` (troque `TERM_VERSION` ao mudar) |
| Perguntas da anamnese e quais viram alerta | `src/content/anamnese.ts` |
| Cores e fonte | `src/app/globals.css` |

## LGPD e segurança
- Ficha, notas de revisão e anotações de atendimento ficam criptografadas (AES-256-GCM) com `DATA_ENCRYPTION_KEY`. Sem a chave ninguém lê, nem pelo painel do Supabase. **Guarde uma cópia da chave fora da Vercel.**
- RLS ligado em todas as tabelas, sem policies: a chave pública do Supabase não lê nada. Só o servidor do app acessa o banco.
- O Google Agenda recebe só nome e serviço, nunca dado de saúde.
- `audit_log` registra quem viu ficha, aceitou termo, revisou, cancelou, excluiu.
- Limite de 5 tentativas de login a cada 15 minutos (cliente e admin).
- O texto do termo é um ponto de partida. Precisa de revisão jurídica antes de abrir para as clientes.

## Rodar local
```bash
npm install
npx supabase start -x realtime,storage-api,imgproxy,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
cp .env.example .env.local   # preencha com os valores que o supabase start mostrar
npm run dev
```
Crie a admin local: `curl -X POST http://127.0.0.1:54321/auth/v1/admin/users -H "apikey: <SECRET_KEY>" -H "Authorization: Bearer <SECRET_KEY>" -H "Content-Type: application/json" -d '{"email":"podologa@exemplo.com","password":"...","email_confirm":true}'`

## Preview rápido (sem Google Agenda)
1. Supabase: novo projeto, região São Paulo. SQL Editor › New query › colar `supabase/setup.sql` › Run.
2. Supabase: Authentication › Users › Add user (marcar Auto Confirm). Authentication › Sign In: desligar novos cadastros.
3. Vercel: Add New › Project › importar este repositório › colar as variáveis (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ADMIN_EMAILS`, `SESSION_SECRET`, `DATA_ENCRYPTION_KEY`) › Deploy.

## Publicar (precisa do sim do Bruno)
1. **Supabase**: criar projeto na região *South America (São Paulo)*. Em Authentication › Sign In, desligar "Allow new users to sign up". Rodar `npx supabase link` e `npx supabase db push` (e o `seed.sql` no SQL Editor, se quiser os exemplos). Criar a usuária da podóloga em Authentication › Users.
2. **Vercel**: importar o repositório, colar as variáveis do `.env.example`. `vercel.json` já fixa a região `gru1` (São Paulo) e um cron diário que reenvia ao Google o que tiver falhado.
3. **Google Agenda**: no Google Cloud, criar projeto, ativar a Google Calendar API, criar uma conta de serviço e uma chave JSON. A podóloga compartilha a agenda dela com o e-mail da conta de serviço com "Fazer alterações nos eventos". Preencher `GOOGLE_*`. Testar em Ajustes › Google Agenda.
4. Trocar os dados de exemplo pelos reais em Ajustes e só então mandar o link para as clientes.
