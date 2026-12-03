#!/usr/bin/env bash
# =============================================================================
# restaurar_pitr.sh — Procedimiento Point-In-Time Recovery (PITR) en PostgreSQL 17 (TR-01)
# Uso:
#   ./infra/scripts/restaurar_pitr.sh <dir_base_backup> <dir_wal> "<YYYY-MM-DD HH:MM:SS-05>" [dir_destino_pgdata]
# Ejemplo:
#   ./infra/scripts/restaurar_pitr.sh ./respaldos/base/base_2026-11-29_070000 ./respaldos/wal "2026-11-30 14:35:00-05" ./tmp_pitr_pgdata
# =============================================================================
set -euo pipefail

BASE_DIR="${1:-}"
WAL_DIR="${2:-}"
TARGET_TIME="${3:-}"
DEST_DATA="${4:-./tmp_pitr_pgdata}"

if [ -z "$BASE_DIR" ] || [ -z "$WAL_DIR" ] || [ -z "$TARGET_TIME" ]; then
    echo "Uso: $0 <dir_base_backup> <dir_wal> \"<YYYY-MM-DD HH:MM:SS-05>\" [dir_destino_pgdata]" >&2
    exit 1
fi

if [ ! -f "${BASE_DIR}/base.tar.gz" ]; then
    echo "[ERROR] No se encontró ${BASE_DIR}/base.tar.gz" >&2
    exit 1
fi

if [ -e "$DEST_DATA" ]; then
    echo "[ERROR] El directorio destino ${DEST_DATA} ya existe. Elige una ruta limpia." >&2
    exit 1
fi

echo "[PITR] 1. Preparando directorio de datos limpio: ${DEST_DATA}"
mkdir -p "$DEST_DATA"
chmod 700 "$DEST_DATA"

echo "[PITR] 2. Extrayendo respaldo base (${BASE_DIR}/base.tar.gz)..."
tar -xzf "${BASE_DIR}/base.tar.gz" -C "$DEST_DATA"

if [ -f "${BASE_DIR}/pg_wal.tar.gz" ]; then
    mkdir -p "${DEST_DATA}/pg_wal"
    tar -xzf "${BASE_DIR}/pg_wal.tar.gz" -C "${DEST_DATA}/pg_wal"
fi

echo "[PITR] 3. Configurando recovery.signal y postgresql.auto.conf para PITR..."
touch "${DEST_DATA}/recovery.signal"
cat >> "${DEST_DATA}/postgresql.auto.conf" <<EOF
restore_command = 'cp /wal/%f %p'
recovery_target_time = '${TARGET_TIME}'
recovery_target_action = 'promote'
EOF

echo "[PITR] 4. Directorio listo en ${DEST_DATA}."
echo "Para levantar un contenedor aislado con este PITR y validar antes de promover:"
echo "  docker run --rm -d --name vint_pitr_verify \\"
echo "    -v \"\$(pwd)/${DEST_DATA}:/var/lib/postgresql/data\" \\"
echo "    -v \"\$(pwd)/${WAL_DIR}:/wal:ro\" \\"
echo "    -p 5435:5432 postgres:17-alpine"
