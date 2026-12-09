#!/usr/bin/env bash
# =============================================================================
# sync_rclone.sh — Sincronización cifrada fuera del sitio (TR-01)
# Requiere remoto 'vint-cifrado' configurado con rclone crypt sobre Google Drive.
# =============================================================================
set -euo pipefail

RESPALDOS_DIR="${1:-./respaldos}"
RCLONE_REMOTE="${RCLONE_REMOTE:-vint-cifrado:respaldos}"
DRY_RUN="${DRY_RUN:-0}"

if [ ! -d "$RESPALDOS_DIR" ]; then
    echo "[ERROR] No existe el directorio de respaldos: $RESPALDOS_DIR" >&2
    exit 1
fi

if ! command -v rclone >/dev/null 2>&1; then
    echo "[ERROR] rclone no está instalado. Instálalo desde https://rclone.org/install/" >&2
    exit 1
fi

# Asegurar permisos estrictos 700 en el directorio local de respaldos
chmod 700 "$RESPALDOS_DIR"
find "$RESPALDOS_DIR" -maxdepth 1 -type d -exec chmod 700 {} +

FLAGS=(--progress --checksum --log-level INFO)
if [ "$DRY_RUN" = "1" ]; then
    FLAGS+=(--dry-run)
    echo "[sync_rclone] Modo DRY-RUN activado (sin cambios remotos)"
fi

echo "[sync_rclone] Sincronizando ${RESPALDOS_DIR} -> ${RCLONE_REMOTE}"
rclone sync "$RESPALDOS_DIR" "$RCLONE_REMOTE" "${FLAGS[@]}"
echo "[sync_rclone] Sincronización completada."
