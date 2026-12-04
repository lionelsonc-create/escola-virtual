#!/bin/sh
set -e

# ---------------------------------------------------------------------------
# Escola Virtual — entrypoint do container
# Sobe um PostgreSQL local (dados persistidos no volume /data), aplica o
# schema de forma idempotente, garante o seed e inicia a API.
# ---------------------------------------------------------------------------

export PGDATA="${PGDATA:-/data/pgdata}"
export PGHOST="${PGHOST:-127.0.0.1}"
export PGPORT="${PGPORT:-5432}"
export PGUSER="${PGUSER:-postgres}"
export PGPASSWORD="${PGPASSWORD:-postgres}"
export PGDATABASE="${PGDATABASE:-escola_virtual}"

# Localiza os binários do PostgreSQL (Alpine instala em /usr/lib/postgresql*/bin)
for dir in /usr/lib/postgresql*/bin /usr/local/pgsql/bin; do
  if [ -d "$dir" ]; then
    PATH="$dir:$PATH"
  fi
done
export PATH

mkdir -p "$PGDATA" /var/run/postgresql /data
chown -R postgres:postgres "$PGDATA" /var/run/postgresql /data 2>/dev/null || true

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  echo "🐘 Inicializando cluster PostgreSQL em $PGDATA..."
  su-exec postgres initdb -D "$PGDATA" --auth=trust --encoding=UTF8 --locale=C >/dev/null
fi

echo "🐘 Iniciando PostgreSQL..."
su-exec postgres pg_ctl -D "$PGDATA" -l /data/postgres.log \
  -o "-c listen_addresses=127.0.0.1 -c port=$PGPORT -c max_connections=30 -c shared_buffers=32MB -c work_mem=2MB -c maintenance_work_mem=32MB -c effective_cache_size=64MB" \
  -w start

# Garante o banco da aplicação
if ! su-exec postgres psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$PGDATABASE'" | grep -q 1; then
  echo "🐘 Criando banco $PGDATABASE..."
  su-exec postgres createdb "$PGDATABASE"
fi

echo "🔧 Aplicando schema..."
node src/db/migrate.js

echo "🌱 Garantindo dados iniciais..."
node src/db/seed.js

echo "🚀 Iniciando API na porta ${PORT:-3000}..."
exec node src/server.js
