# Agendamento online · Ana Paula Tomé Podologia & Manicure

App para as clientes agendarem sozinhas e para a profissional cuidar da agenda e das fichas.
Visual com a identidade da marca (Índigo, Marfim, Poppins, símbolo como ícone do app).
Next.js 16 (Vercel) + Supabase Postgres e Auth (região São Paulo) + Google Agenda.

## O que tem

**Cliente** (celular primeiro)
- Página inicial com serviços e preços.
- Agendamento em 4 passos: serviço → dia e horário (só os livres) → nome, WhatsApp e senha de 4 números → confirmar.
- Primeira vez: termo de consentimento obrigatório (aceite registrado com data, hora, IP, navegador, versão e hash do texto) e depois a ficha de anamnese. Sem as duas coisas o servidor recusa o agendamento.
- "Meus horários": próximos, histórico, trocar horário e cancelar (até X horas antes), salvar na agenda do celular (.ics ou Google), atualizar ficha, sair.
- Dia lotado: lista de espera sem login (nome e WhatsApp).
- Instalável na tela inicial (PWA), com convite e vídeo para Android e iPhone na página inicial e depois do agendamento. No Chrome do Android o botão "Instalar" instala direto (se o Chrome ainda não liberou, espera até uns 30 segundos); no iPhone abre o vídeo. O convite some quando o site já foi aberto como app ou depois de "Já instalei"; no celular, o link "Instalar o app no celular", no rodapé, traz ele de volta (`src/components/InstalarApp.tsx`, vídeos em `public/instalar/`).

**Profissional** (`/admin`, login por e-mail e senha no Supabase Auth)
- Agenda em dia, semana e mês, com alertas de saúde em vermelho, selo de "primeira vez" e "ficha para revisar".
- Pausa automática entre uma cliente e outra (Ajustes › regras da agenda).
- Marcar atendida (com forma de pagamento) / faltou, remarcar, cancelar com motivo, bloquear horário ou vários dias (folga, férias), encaixar cliente.
- Cartão "Lembrar as clientes": mensagem pronta no WhatsApp para o próximo dia com atendimento. Botão "Pedir avaliação" depois do atendimento (link do Google em Ajustes).
- Lista de espera do dia, com mensagem pronta para chamar quem está esperando.
- Resumo do mês: faturamento, formas de pagamento, faltas, cancelamentos, clientes novas, serviços mais feitos e clientes para chamar de volta (retorno sugerido por serviço ou 60 dias sem vir).
- Avisos no celular quando alguém agenda, troca ou cancela (Ajustes › Avisos no celular). No iPhone só funciona com o painel instalado na tela inicial (iOS 16.4+). Nunca leva dado de saúde.
- Clientes: busca por nome (sem acento) ou WhatsApp, cadastro, ficha com histórico de versões, revisão com notas, anotação por atendimento, gerar senha nova, excluir todos os dados (pedido LGPD).
- Ajustes: serviços, preços e durações, horário de atendimento por dia, regras da agenda, dados do estúdio, teste do Google Agenda.

## Onde editar

| O quê | Onde |
|---|---|
| Serviços, preços, durações, horários, WhatsApp, endereço | Painel › Ajustes (fica no banco) |
| Dados de exemplo iniciais | `supabase/seed.sql` |
| Texto do termo | `src/content/termo.ts` (troque `TERM_VERSION` ao mudar) |
| Perguntas da anamnese e quais viram alerta | `src/content/anamnese.ts` |
| Cores e fonte | `src/app/globals.css` e `src/app/layout.tsx` |
| Logo, símbolo e pegadas (vetores do manual) | `src/components/Brand.tsx` |
| Ícones do app e ilustração | `public/icons/`, `src/app/icon.svg`, `src/app/apple-icon.png`, `public/brand/` |

## LGPD e segurança
- Ficha, notas de revisão e anotações de atendimento ficam criptografadas (AES-256-GCM) com `DATA_ENCRYPTION_KEY`. Sem a chave ninguém lê, nem pelo painel do Supabase. **Guarde uma cópia da chave fora da Vercel.**
- RLS ligado em todas as tabelas, sem policies: a chave pública do Supabase não lê nada. Só o servidor do app acessa o banco.
- O Google Agenda recebe só nome e serviço, nunca dado de saúde.
- `audit_log` registra quem viu ficha, aceitou termo, revisou, cancelou, excluiu.
- Limite de 5 tentativas de login a cada 15 minutos (cliente e admin).
- O texto do termo é um ponto de partida. Precisa de revisão jurídica antes de abrir para as clientes.
- Backup semanal criptografado pelo GitHub Actions (`.github/workflows/backup.yml`), guardado 90 dias como artefato. Para ligar: em Settings › Secrets › Actions do repositório, criar `BACKUP_DATABASE_URL` (conexão direta do Supabase) e `BACKUP_PASSPHRASE` (senha longa, guardada fora do GitHub). Para abrir: `gpg -d backup.sql.gz.gpg | gunzip > backup.sql`.
- O cron diário (`/api/cron/sync`) também mantém o Supabase gratuito acordado (ele pausa depois de 7 dias parado) e limpa lista de espera vencida.

## Rodar local (um comando)
Precisa de Node 20+ e Docker Desktop aberto.
```bash
npm run local        # sobe banco, login, cria conta de teste e abre o site em http://localhost:3000
npm run local:stop   # desliga o banco depois do Ctrl+C
```
Painel: `http://localhost:3000/admin` com `podologa@exemplo.com` / `senha-teste-123`.
O script mostra também o endereço para abrir no celular, na mesma rede Wi-Fi.

## Preview rápido (sem Google Agenda)
1. Supabase: novo projeto, região São Paulo. SQL Editor › New query › colar `supabase/setup.sql` › Run.
2. Supabase: Authentication › Users › Add user (marcar Auto Confirm). Authentication › Sign In: desligar novos cadastros.
3. Vercel: Add New › Project › importar este repositório › colar as variáveis (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ADMIN_EMAILS`, `SESSION_SECRET`, `DATA_ENCRYPTION_KEY`, `APP_URL`, `CRON_SECRET`) › Deploy.
4. Avisos no celular: `npx web-push generate-vapid-keys` e colar `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` (mailto: do estúdio).

## Publicar (precisa do sim do Bruno)
1. **Supabase**: criar projeto na região *South America (São Paulo)*. Em Authentication › Sign In, desligar "Allow new users to sign up". Rodar `npx supabase link` e `npx supabase db push` (e o `seed.sql` no SQL Editor, se quiser os exemplos). Criar a usuária da profissional em Authentication › Users.
2. **Vercel**: importar o repositório, colar as variáveis do `.env.example`. `vercel.json` já fixa a região `gru1` (São Paulo) e um cron diário que reenvia ao Google o que tiver falhado.
3. **Google Agenda**: no Google Cloud, criar projeto, ativar a Google Calendar API, criar uma conta de serviço e uma chave JSON. A profissional compartilha a agenda dela com o e-mail da conta de serviço com "Fazer alterações nos eventos". Preencher `GOOGLE_*`. Testar em Ajustes › Google Agenda.
4. Trocar os dados de exemplo pelos reais em Ajustes (retorno sugerido de cada serviço, pausa entre clientes, link de avaliação do Google) e só então mandar o link para as clientes.

## Em espera (custa ou depende de decisão)
- Hospedagem: Supabase (limite de projetos grátis atingido) e Vercel.
- Domínio próprio.
- Lembrete automático no WhatsApp (API paga). Hoje o lembrete é um toque: o painel monta a mensagem e abre o WhatsApp.
- Revisão jurídica do termo.
- Google Agenda: precisa da conta Google dela.
- Sinal via Pix e fotos de antes/depois: depende da política do estúdio.

### Deploy automático na Vercel (plano grátis)

O repositório é público para que a Vercel (plano Hobby) publique sozinha todo commit na `main`. Senhas e chaves ficam só nas variáveis da Vercel; nunca commite `.env`. Depois de mudar uma variável em Settings › Environment Variables, é preciso um novo deploy para ela valer.
