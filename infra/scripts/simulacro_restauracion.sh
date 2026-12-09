#!/usr/bin/env bash
# =============================================================================
# simulacro_restauracion.sh — Simulacro de restauración en proyecto aislado (TR-01)
# Levanta el proyecto Docker Compose 'vint-simulacro' (puerto 5433),
# verifica el checksum SHA-256 del último .dump, restaura y audita conteos.
# =============================================================================
set -euo pipefail

# En Git Bash (Windows) evita que rutas del contenedor como /tmp/simulacro.dump
# se conviertan en rutas de Windows al pasarlas a docker.
export MSYS_NO_PATHCONV=1

COMPOSE_FILE="${COMPOSE_FILE:-infra/docker-compose.simulacro.yml}"
PROJECT_NAME="vint-simulacro"
RESPALDOS_LOGICOS="${RESPALDOS_LOGICOS:-./respaldos/logicos}"
DUMP_ARG="${1:-}"

if [ -n "$DUMP_ARG" ]; then
    LATEST_DUMP="$DUMP_ARG"
else
    LATEST_DUMP="$(ls -1t "${RESPALDOS_LOGICOS}"/*.dump 2>/dev/null | head -n 1 || true)"
fi

if [ -z "$LATEST_DUMP" ] || [ ! -f "$LATEST_DUMP" ]; then
    echo "[ERROR] No se encontró ningún archivo .dump en ${RESPALDOS_LOGICOS}" >&2
    exit 1
fi

echo "[simulacro] Respaldo seleccionado: ${LATEST_DUMP}"

SHA_FILE="${LATEST_DUMP%.dump}.sha256"
if [ -f "$SHA_FILE" ]; then
    echo "[simulacro] Verificando checksum SHA-256..."
    (cd "$(dirname "$LATEST_DUMP")" && sha256sum -c "$(basename "$SHA_FILE")")
fi

echo "[simulacro] Levantando entorno aislado (${PROJECT_NAME})..."
docker compose -f "$COMPOSE_FILE" -p "$PROJECT_NAME" up -d --wait

CONTAINER_ID="$(docker compose -f "$COMPOSE_FILE" -p "$PROJECT_NAME" ps -q db_simulacro)"
PGUSER="${POSTGRES_USER:-vint_admin}"
PGDB="${POSTGRES_DB:-vint_db}"

echo "[simulacro] Copiando dump al contenedor aislado y ejecutando pg_restore..."
docker cp "$LATEST_DUMP" "${CONTAINER_ID}:/tmp/simulacro.dump"
if docker exec "$CONTAINER_ID" pg_restore \
    -U "$PGUSER" -d "$PGDB" --clean --if-exists --no-owner --no-privileges /tmp/simulacro.dump; then
    echo "[simulacro] pg_restore terminó sin errores."
else
    echo "[simulacro] AVISO: pg_restore reportó errores (ver arriba). Revisa si son solo avisos de objetos inexistentes."
fi

echo "[simulacro] Verificando tablas restauradas:"
docker exec "$CONTAINER_ID" psql -U "$PGUSER" -d "$PGDB" -c "
SELECT schemaname, relname AS tabla, n_live_tup AS filas_estimadas
FROM pg_stat_user_tables
ORDER BY schemaname, relname;
"

echo "[simulacro] Limpiando contenedor y volumen temporal de simulacro..."
if [ "${KEEP_SIMULACRO:-0}" != "1" ]; then
    docker compose -f "$COMPOSE_FILE" -p "$PROJECT_NAME" down -v
    echo "[simulacro] Entorno ${PROJECT_NAME} eliminado limpiamente."
else
    echo "[simulacro] KEEP_SIMULACRO=1 activo; instancia disponible en localhost:5433."
fi
