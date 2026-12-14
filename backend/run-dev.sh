#!/usr/bin/env bash
# Start the API with the Neon credentials from the repo root .env.local
# and local development secrets from backend/.env (created on first run).
set -e
cd "$(dirname "$0")"

if [ ! -f .env ]; then
  echo "Creating backend/.env with development secrets"
  {
    echo "JWT_SECRET=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
    echo "TICKET_SECRET=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  } > .env
fi

# Load KEY=VALUE files without letting quotes or special characters break the shell.
load_env() {
  local file="$1"
  [ -f "$file" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      ''|'#'*) continue ;;
    esac
    local key="${line%%=*}"
    local value="${line#*=}"
    case "$value" in
      \"*\") value="${value%\"}"; value="${value#\"}" ;;
      \'*\') value="${value%\'}"; value="${value#\'}" ;;
    esac
    export "$key=$value"
  done < "$file"
}

load_env ../.env.local
load_env .env

export APP_PORT="${APP_PORT:-8080}"
export APP_CORS_ALLOWED_ORIGINS="${APP_CORS_ALLOWED_ORIGINS:-http://localhost:5173,http://127.0.0.1:5173}"

exec ./mvnw spring-boot:run
