#!/usr/bin/env bash
# =============================================================================
# extraer_supabase.sh — Extracción reproducible desde Supabase Cloud (TR-02)
#
# SOLO LEE Supabase: no modifica nada en el origen.
#
# Requisitos de entorno (en infra/.env o exportados):
#   SUPABASE_DB_URL           URL PostgreSQL directa de Supabase
#   SUPABASE_URL              URL HTTP del proyecto (para descargar Storage)
#   SUPABASE_SERVICE_ROLE_KEY Clave service_role (para descargar Storage)
#
# Qué genera (todo está en .gitignore):
#   migraciones/staging_auth_users.csv      cuentas de auth.users
#   migraciones/datos/<esquema.tabla>.csv   una por tabla de tablas_migracion.txt
#   media_export/{prendas,avatars}/...      archivos de Storage (con subcarpetas)
#
# psql: usa el del equipo si existe; si no, uno dentro de Docker (postgres:17-alpine).
# Ejecutar desde la raíz del repositorio: ./migraciones/extraer_supabase.sh
# =============================================================================
set -euo pipefail

if [ -f "infra/.env" ]; then
    set -a
    # shellcheck disable=SC1091
    . "infra/.env"
    set +a
fi

if [ -z "${SUPABASE_DB_URL:-}" ]; then
    echo "[ERROR] Define SUPABASE_DB_URL en infra/.env o en el entorno." >&2
    exit 1
fi

OUT_DIR="migraciones"
DATOS_DIR="${OUT_DIR}/datos"
TABLAS_FILE="${OUT_DIR}/tablas_migracion.txt"
MEDIA_EXPORT_DIR="./media_export"

if [ ! -f "$TABLAS_FILE" ]; then
    echo "[ERROR] No existe ${TABLAS_FILE}. Ejecuta el script desde la raíz del repositorio." >&2
    exit 1
fi

# Carpeta de datos limpia para no mezclar extracciones
rm -rf "$DATOS_DIR"
mkdir -p "$DATOS_DIR" "${MEDIA_EXPORT_DIR}/prendas" "${MEDIA_EXPORT_DIR}/avatars"

# --- psql: del equipo o dentro de Docker -------------------------------------
if command -v psql >/dev/null 2>&1; then
    PSQL_MODE="host"
elif command -v docker >/dev/null 2>&1; then
    PSQL_MODE="docker"
    HOST_DIR="$(pwd)"
    if command -v cygpath >/dev/null 2>&1; then HOST_DIR="$(cygpath -w "$HOST_DIR")"; fi
else
    echo "[ERROR] Se necesita psql o Docker para extraer los datos." >&2
    exit 1
fi

# Ejecuta psql contra Supabase; en modo docker la carpeta del repo se monta en /repo
psql_supabase() {
    if [ "$PSQL_MODE" = "host" ]; then
        psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -X -q "$@"
    else
        MSYS_NO_PATHCONV=1 docker run --rm -i -v "${HOST_DIR}:/repo" -w /repo \
            postgres:17-alpine psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -X -q "$@"
    fi
}

echo "[extraer] 1/3 Exportando auth.users -> ${OUT_DIR}/staging_auth_users.csv"
psql_supabase -c "\copy (
    SELECT id, email, encrypted_password, raw_user_meta_data, phone, created_at
    FROM auth.users
    WHERE deleted_at IS NULL
) TO '${OUT_DIR}/staging_auth_users.csv' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')"

echo "[extraer] 2/3 Exportando tablas de negocio -> ${DATOS_DIR}/"
# Se lee por el descriptor 3: "docker run -i" consumiría la entrada estándar del bucle.
while IFS='|' read -r fase tabla columnas filtro <&3; do
    case "$fase" in ''|\#*) continue ;; esac
    existe="$(psql_supabase -At -c "SELECT to_regclass('${tabla}') IS NOT NULL")"
    if [ "$existe" != "t" ]; then
        echo "  [--] ${tabla}: no existe en Supabase; se omite."
        continue
    fi
    psql_supabase -c "\copy (SELECT ${columnas} FROM ${tabla}) TO '${DATOS_DIR}/${tabla}.csv' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')"
    filas="$(($(wc -l < "${DATOS_DIR}/${tabla}.csv") - 1))"
    echo "  [OK] ${tabla}: ${filas} fila(s) (líneas CSV)"
done 3< "$TABLAS_FILE"

echo "[extraer] 3/3 Descargando Supabase Storage (buckets: prendas, avatars)..."
PYTHON_BIN="$(command -v python3 || command -v python || true)"
if [ -n "${SUPABASE_URL:-}" ] && [ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ] && [ -n "$PYTHON_BIN" ]; then
    "$PYTHON_BIN" - <<'PYEOF'
import json, os, urllib.parse, urllib.request

supabase_url = os.environ["SUPABASE_URL"].rstrip("/")
service_key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
headers = {"Authorization": f"Bearer {service_key}", "apikey": service_key, "Content-Type": "application/json"}


def listar(bucket, prefix):
    """Lista recursivamente: las carpetas vienen con id = None."""
    offset = 0
    while True:
        req = urllib.request.Request(
            f"{supabase_url}/storage/v1/object/list/{bucket}",
            data=json.dumps({"prefix": prefix, "limit": 100, "offset": offset}).encode(),
            headers=headers, method="POST",
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            items = json.loads(resp.read().decode())
        for it in items:
            nombre = it.get("name")
            if not nombre:
                continue
            ruta = f"{prefix}{nombre}"
            if it.get("id") is None:
                yield from listar(bucket, ruta + "/")
            else:
                yield ruta
        if len(items) < 100:
            return
        offset += 100


for bucket in ("prendas", "avatars"):
    destino = os.path.join("./media_export", bucket)
    total = 0
    for ruta in listar(bucket, ""):
        req = urllib.request.Request(
            f"{supabase_url}/storage/v1/object/authenticated/{bucket}/{urllib.parse.quote(ruta, safe='/')}",
            headers={"Authorization": f"Bearer {service_key}", "apikey": service_key},
        )
        archivo = os.path.join(destino, *ruta.split("/"))
        os.makedirs(os.path.dirname(archivo), exist_ok=True)
        with urllib.request.urlopen(req, timeout=60) as resp, open(archivo, "wb") as out:
            out.write(resp.read())
        total += 1
    print(f"  [OK] bucket '{bucket}': {total} archivo(s)")
PYEOF
else
    echo "  [WARN] Se omite Storage: faltan SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY o Python."
fi

echo "[extraer] Extracción finalizada. Siguiente paso: ./migraciones/migrar.sh --apply"
