#!/usr/bin/env bash
# =============================================================================
# restaurar_logico.sh — Restauración lógica verificada desde .dump + .sha256 (TR-01)
# Uso:
#   ./infra/scripts/restaurar_logico.sh <archivo.dump> [nombre_db] [host] [puerto] [usuario]
# =============================================================================
set -euo pipefail

DUMP_FILE="${1:-}"
TARGET_DB="${2:-${POSTGRES_DB:-vint_db}}"
TARGET_HOST="${3:-localhost}"
TARGET_PORT="${4:-5432}"
TARGET_USER="${5:-${POSTGRES_USER:-vint_admin}}"

if [ -z "$DUMP_FILE" ] || [ ! -f "$DUMP_FILE" ]; then
    echo "Uso: $0 <ruta/vint_YYYY-MM-DD_HHMMSS.dump> [db] [host] [puerto] [usuario]" >&2
    exit 1
fi

SHA_FILE="${DUMP_FILE%.dump}.sha256"
if [ -f "$SHA_FILE" ]; then
    echo "[restaurar_logico] Verificando integridad SHA-256..."
    (cd "$(dirname "$DUMP_FILE")" && sha256sum -c "$(basename "$SHA_FILE")")
else
    echo "[WARN] No se encontró archivo de checksum ${SHA_FILE}; continuando sin verificación."
fi

echo "[restaurar_logico] Restaurando ${DUMP_FILE} en ${TARGET_HOST}:${TARGET_PORT}/${TARGET_DB}..."
pg_restore \
    --host="$TARGET_HOST" \
    --port="$TARGET_PORT" \
    --username="$TARGET_USER" \
    --dbname="$TARGET_DB" \
    --clean \
    --if-exists \
    --no-owner \
    --no-privileges \
    --verbose \
    "$DUMP_FILE"

echo "[restaurar_logico] Restauración completada."
