#!/bin/sh
# =============================================================================
# respaldo.sh — Respaldo automatizado VINT (TR-01)
# - Respaldo lógico diario (pg_dump -F c) + SHA-256
# - Respaldo físico completo semanal los domingos (pg_basebackup -Ft -z -X stream)
# - Compresión diaria de archivos multimedia (/media -> media_$FECHA.tar.gz)
# - Retención: 7 días lógicos, 30 días media, 28 días base y WAL
# =============================================================================
set -eu

FECHA="$(date -u +%Y-%m-%d_%H%M%S)"
DIA_SEMANA="$(date -u +%u)"  # 7 = Domingo

DIR_RESPALDOS="/respaldos"
DIR_LOGICOS="${DIR_RESPALDOS}/logicos"
DIR_BASE="${DIR_RESPALDOS}/base"
DIR_MEDIA="${DIR_RESPALDOS}/media"
DIR_WAL="${DIR_RESPALDOS}/wal"

PGHOST="${PGHOST:-db}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-vint_admin}"
PGDATABASE="${PGDATABASE:-vint_db}"

mkdir -p "$DIR_LOGICOS" "$DIR_BASE" "$DIR_MEDIA" "$DIR_WAL"

echo "[$(date -u +%FT%TZ)] === Inicio respaldo VINT ==="

# 1. Respaldo lógico diario en formato custom (-F c) + checksum SHA-256
DUMP_FILE="${DIR_LOGICOS}/vint_${FECHA}.dump"
SHA_FILE="${DIR_LOGICOS}/vint_${FECHA}.sha256"

echo "[respaldo] Generando dump lógico: ${DUMP_FILE}"
pg_dump -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -F c -Z 6 -f "$DUMP_FILE"
(cd "$DIR_LOGICOS" && sha256sum "$(basename "$DUMP_FILE")" > "$(basename "$SHA_FILE")")
echo "[respaldo] Checksum generado: ${SHA_FILE}"

# 2. Respaldo físico completo los domingos (pg_basebackup)
if [ "$DIA_SEMANA" = "7" ] || [ "${FORZAR_BASEBACKUP:-0}" = "1" ]; then
    BASE_DIR="${DIR_BASE}/base_${FECHA}"
    echo "[respaldo] Domingo detectado (o forzado): ejecutando pg_basebackup en ${BASE_DIR}"
    mkdir -p "$BASE_DIR"
    pg_basebackup -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -D "$BASE_DIR" -Ft -z -X stream -P
    echo "[respaldo] pg_basebackup completado."
else
    echo "[respaldo] Día ${DIA_SEMANA} (no domingo): se omite pg_basebackup semanal."
fi

# 3. Respaldo de archivos multimedia (/media)
MEDIA_TAR="${DIR_MEDIA}/media_${FECHA}.tar.gz"
if [ -d /media ] && [ "$(ls -A /media 2>/dev/null || true)" ]; then
    echo "[respaldo] Comprimiendo /media en ${MEDIA_TAR}"
    tar -czf "$MEDIA_TAR" -C /media .
else
    echo "[respaldo] /media vacío o sin archivos; generando archivo comprimido vacío de trazabilidad."
    tar -czf "$MEDIA_TAR" -T /dev/null
fi

# 4. Política de retención
echo "[respaldo] Aplicando política de retención..."
# Lógicos: 7 días
find "$DIR_LOGICOS" -type f \( -name "*.dump" -o -name "*.sha256" \) -mtime +7 -delete
# Media: 30 días
find "$DIR_MEDIA" -type f -name "*.tar.gz" -mtime +30 -delete
# Base y WAL: 28 días
find "$DIR_BASE" -mindepth 1 -maxdepth 1 -type d -mtime +28 -exec rm -rf {} +
find "$DIR_WAL" -type f -mtime +28 -delete

echo "[$(date -u +%FT%TZ)] === Respaldo VINT finalizado correctamente ==="
