#!/usr/bin/env bash
# Sobe o app completo no seu computador: banco + login (Supabase local) e o site.
# Uso: npm run local      Para parar: Ctrl+C e depois "npm run local:stop"
set -euo pipefail
cd "$(dirname "$0")/.."

ADMIN_EMAIL="podologa@exemplo.com"
ADMIN_PASSWORD="senha-teste-123"
PORT="${PORT:-3000}"

say() { printf "\n\033[1;32m▸ %s\033[0m\n" "$1"; }
fail() { printf "\n\033[1;31m✗ %s\033[0m\n" "$1"; exit 1; }

command -v node >/dev/null || fail "Instale o Node.js 20 ou mais novo: https://nodejs.org"
command -v docker >/dev/null || fail "Instale o Docker Desktop: https://www.docker.com/products/docker-desktop"
docker info >/dev/null 2>&1 || fail "Abra o Docker Desktop, espere aparecer 'Engine running' e rode de novo."

if [ ! -d node_modules ]; then
  say "Instalando dependências (só na primeira vez)"
  npm install
fi

say "Subindo banco e login (a primeira vez baixa uns arquivos e pode levar alguns minutos)"
export SUPABASE_TELEMETRY_DISABLED=1
if ! npx supabase status >/dev/null 2>&1; then
  npx supabase start -x realtime,storage-api,imgproxy,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
fi

STATUS="$(npx supabase status -o env 2>/dev/null)"
val() { printf '%s\n' "$STATUS" | grep -E "^$1=" | head -1 | cut -d= -f2- | tr -d '"'; }
API_URL="$(val API_URL)"
DB_URL="$(val DB_URL)"
PUBLIC_KEY="$(val PUBLISHABLE_KEY)"; [ -n "$PUBLIC_KEY" ] || PUBLIC_KEY="$(val ANON_KEY)"
SECRET_KEY="$(val SECRET_KEY)"; [ -n "$SECRET_KEY" ] || SECRET_KEY="$(val SERVICE_ROLE_KEY)"
[ -n "$API_URL" ] && [ -n "$DB_URL" ] || fail "Não consegui ler os dados do Supabase local. Rode 'npx supabase status' e me mande o que aparecer."

if [ ! -f .env.local ]; then
  say "Criando .env.local com chaves novas"
  cat > .env.local <<ENV
# LOCAL. Gerado por scripts/local.sh. Não usar em produção.
DATABASE_URL=$DB_URL
SUPABASE_URL=$API_URL
SUPABASE_ANON_KEY=$PUBLIC_KEY
ADMIN_EMAILS=$ADMIN_EMAIL
SESSION_SECRET=$(openssl rand -base64 48 | tr -d '\n')
DATA_ENCRYPTION_KEY=$(openssl rand -base64 32 | tr -d '\n')
# permite login pelo celular na mesma rede Wi-Fi (http)
COOKIE_SECURE=false
ENV
fi

# chaves dos avisos no celular (Web Push), se ainda não existirem
if ! grep -q '^VAPID_PUBLIC_KEY=' .env.local; then
  KEYS="$(npx --no-install web-push generate-vapid-keys --json)"
  {
    echo "VAPID_PUBLIC_KEY=$(node -e 'console.log(JSON.parse(process.argv[1]).publicKey)' "$KEYS")"
    echo "VAPID_PRIVATE_KEY=$(node -e 'console.log(JSON.parse(process.argv[1]).privateKey)' "$KEYS")"
    echo "VAPID_SUBJECT=mailto:avisos@example.com"
  } >> .env.local
fi

say "Criando a conta de teste da profissional"
curl -s -o /dev/null -X POST "$API_URL/auth/v1/admin/users" \
  -H "apikey: $SECRET_KEY" -H "Authorization: Bearer $SECRET_KEY" -H "Content-Type: application/json" \
  -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\",\"email_confirm\":true}" || true

say "Preparando o site"
npx next build >/dev/null || fail "O build falhou. Rode 'npx next build' e me mande o erro."

IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}' || true)"
printf "\n\033[1m================ PRONTO ================\033[0m\n"
printf "Área da cliente:   http://localhost:%s\n" "$PORT"
printf "Painel do estúdio:  http://localhost:%s/admin\n" "$PORT"
printf "   e-mail: %s   senha: %s\n" "$ADMIN_EMAIL" "$ADMIN_PASSWORD"
if [ -n "$IP" ]; then
  printf "\nNo celular (mesmo Wi-Fi): http://%s:%s\n" "$IP" "$PORT"
fi
printf "\nPara parar: Ctrl+C e depois npm run local:stop\n\n"

exec npx next start -H 0.0.0.0 -p "$PORT"
