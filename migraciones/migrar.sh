#!/usr/bin/env bash
# =============================================================================
# migrar.sh — Orquestador reproducible de migración Supabase -> PostgreSQL 17 (TR-02)
#
# Ejecutar desde la raíz del repositorio. Modos:
#   ./migraciones/migrar.sh --extract    # Extrae cuentas, datos y Storage de Supabase (solo lectura)
#   ./migraciones/migrar.sh --dry-run    # Revisa archivos y prueba 1_up.sql con ROLLBACK
#   ./migraciones/migrar.sh --apply      # Crea el esquema y carga los datos extraídos
#   ./migraciones/migrar.sh --validate   # Auditoría post-migración + /health de la API
#   ./migraciones/migrar.sh --rollback   # Ejecuta 1_down.sql en el destino
#
# Orden de --apply (cada paso en su propia transacción; si uno falla, se detiene):
#   1. 1_up.sql                     esquema, vistas, funciones
#   2. 2a_preparar_carga.sql        verifica base vacía y quita semillas de catálogos
#   3. Fase "base"                  seguridad, catálogo, ventas, facturación (IDs originales)
#   4. 2b_sincronizar_secuencias    para que los perfiles nuevos no choquen con IDs cargados
#   5. staging + 2_cargar_usuarios  hashes bcrypt y cuentas sin perfil
#   6. Fase "public"                pedidos, favoritos, notificaciones, mensajes...
#   7. 3_reescribir_urls.sql        URLs de Storage -> /media/
#   8. 2b_sincronizar_secuencias    ajuste final
#   9. Copia media_export/ al volumen Docker de /media
#
# Conexión: DATABASE_URL + psql del equipo si existen; si no, `docker exec` sobre
# el contenedor vint_db con PGPASSWORD (pg_hba exige scram-sha-256 también por socket).
# =============================================================================
set -euo pipefail

MODE="${1:---dry-run}"

if [ -f "infra/.env" ]; then
    set -a
    # shellcheck disable=SC1091
    . "infra/.env"
    set +a
fi

CONTAINER_DB="${CONTAINER_DB:-vint_db}"
PGUSER="${POSTGRES_USER:-vint_admin}"
PGDB="${POSTGRES_DB:-vint_db}"
PGPASS="${POSTGRES_PASSWORD:-}"
API_URL="${API_URL:-http://127.0.0.1:8000}"
MEDIA_VOLUME="${MEDIA_VOLUME:-vint_media}"
DATOS_DIR="migraciones/datos"
TABLAS_FILE="migraciones/tablas_migracion.txt"
STAGING_CSV="migraciones/staging_auth_users.csv"
CONT_DIR="/tmp/vint_migracion"   # carpeta de trabajo dentro del contenedor

if [ ! -f "migraciones/1_up.sql" ]; then
    echo "[ERROR] Ejecuta este script desde la raíz del repositorio (no se encontró migraciones/1_up.sql)." >&2
    exit 1
fi

usar_host_psql() {
    [ -n "${DATABASE_URL:-}" ] && command -v psql >/dev/null 2>&1
}

verificar_conexion_docker() {
    if ! command -v docker >/dev/null 2>&1; then
        echo "[ERROR] No hay psql+DATABASE_URL ni Docker disponibles." >&2
        exit 1
    fi
    if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER_DB"; then
        echo "[ERROR] El contenedor ${CONTAINER_DB} no está corriendo. Levántalo con:" >&2
        echo "        docker compose -f infra/docker-compose.yml up -d db" >&2
        exit 1
    fi
    if [ -z "$PGPASS" ]; then
        echo "[ERROR] Falta POSTGRES_PASSWORD (defínelo en infra/.env)." >&2
        exit 1
    fi
}

# psql con un archivo SQL local (stdin) o con argumentos extra
run_psql_file() {
    local sql_file="$1"
    if [ ! -f "$sql_file" ]; then
        echo "[ERROR] No existe: $sql_file" >&2
        exit 1
    fi
    if usar_host_psql; then
        psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$sql_file"
    else
        docker exec -i -e PGPASSWORD="$PGPASS" "$CONTAINER_DB" \
            psql -X -U "$PGUSER" -d "$PGDB" -v ON_ERROR_STOP=1 < "$sql_file"
    fi
}

run_psql_cmd() {
    if usar_host_psql; then
        psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 "$@"
    else
        docker exec -i -e PGPASSWORD="$PGPASS" "$CONTAINER_DB" \
            psql -X -U "$PGUSER" -d "$PGDB" -v ON_ERROR_STOP=1 "$@"
    fi
}

# Ruta con la que psql verá un archivo de datos (local o copiado al contenedor)
ruta_datos() {
    if usar_host_psql; then echo "$1"; else echo "${CONT_DIR}/$(basename "$1")"; fi
}

# Genera y ejecuta, en UNA transacción, la carga de todas las tablas de una fase.
# Cada tabla pasa por una tabla temporal "_m": solo se insertan las filas que
# cumplen el filtro de tablas_migracion.txt y se reporta cuántas se descartan.
cargar_fase() {
    local fase="$1"
    local sql_tmp
    sql_tmp="$(mktemp)"
    {
        echo "\\set ON_ERROR_STOP on"
        echo "BEGIN;"
        # Las fechas sin zona horaria de Supabase están en UTC: interpretarlas como UTC
        # (el contenedor usa TZ=America/Bogota y las correría 5 horas).
        echo "SET LOCAL TIME ZONE 'UTC';"
        echo "CREATE TEMP TABLE _reporte (tabla TEXT, en_origen BIGINT, cargadas BIGINT, errores BIGINT) ON COMMIT DROP;"
        # pg_temp.cargar: convierte cada columna de _m (texto) al tipo real del destino,
        # inserta las filas que cumplen el filtro y, si alguna no se puede convertir o
        # viola una restricción, la descarta con un WARNING en vez de abortar la carga.
        cat <<'SQL'
CREATE FUNCTION pg_temp.cargar(p_tabla regclass, p_cols text[], p_filtro text)
RETURNS TABLE (en_origen bigint, cargadas bigint, errores bigint)
LANGUAGE plpgsql AS $fn$
DECLARE
    v_cast  text;
    v_cols  text;
    v_n     int;
    v_total bigint;
    v_ok    bigint := 0;
    v_err   bigint := 0;
    v_fila  tid;
BEGIN
    SELECT string_agg(format('%I::%s', u.c, format_type(a.atttypid, NULL)), ', ' ORDER BY u.i),
           string_agg(quote_ident(u.c), ', ' ORDER BY u.i),
           count(a.attname)
      INTO v_cast, v_cols, v_n
      FROM unnest(p_cols) WITH ORDINALITY AS u(c, i)
      LEFT JOIN pg_attribute a
             ON a.attrelid = p_tabla AND a.attname = u.c AND a.attnum > 0 AND NOT a.attisdropped;
    IF v_n <> array_length(p_cols, 1) THEN
        RAISE EXCEPTION 'La tabla % no tiene todas las columnas esperadas (%). Revisa 1_up.sql y tablas_migracion.txt.', p_tabla, p_cols;
    END IF;

    EXECUTE 'SELECT count(*) FROM _m' INTO v_total;

    BEGIN
        -- Camino normal: todo de una vez
        EXECUTE format('INSERT INTO %s (%s) SELECT %s FROM _m WHERE %s', p_tabla, v_cols, v_cast, p_filtro);
        GET DIAGNOSTICS v_ok = ROW_COUNT;
    EXCEPTION WHEN OTHERS THEN
        -- Plan B: fila por fila, descartando solo las que fallen
        v_ok := 0;
        FOR v_fila IN EXECUTE format('SELECT ctid FROM _m WHERE %s', p_filtro) LOOP
            BEGIN
                EXECUTE format('INSERT INTO %s (%s) SELECT %s FROM _m WHERE ctid = $1', p_tabla, v_cols, v_cast) USING v_fila;
                v_ok := v_ok + 1;
            EXCEPTION WHEN OTHERS THEN
                v_err := v_err + 1;
                IF v_err <= 5 THEN
                    RAISE WARNING '[carga] % — fila descartada: %', p_tabla, SQLERRM;
                END IF;
            END;
        END LOOP;
    END;

    RETURN QUERY SELECT v_total, v_ok, v_err;
END
$fn$;
SQL
        while IFS='|' read -r f tabla columnas filtro; do
            case "$f" in ''|\#*) continue ;; esac
            [ "$f" = "$fase" ] || continue
            local csv="${DATOS_DIR}/${tabla}.csv"
            if [ ! -f "$csv" ]; then
                echo "\\echo '  [--] ${tabla}: sin archivo de datos (no existía en Supabase); se omite.'"
                continue
            fi
            local defs arreglo
            defs="$(echo "$columnas" | sed 's/,/ text, /g') text"
            arreglo="ARRAY['$(echo "$columnas" | sed "s/,/','/g")']"
            echo "CREATE TEMP TABLE _m (${defs});"
            echo "\\copy _m (${columnas}) FROM '$(ruta_datos "$csv")' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')"
            echo "INSERT INTO _reporte SELECT '${tabla}', * FROM pg_temp.cargar('${tabla}', ${arreglo}, \$filtro\$${filtro}\$filtro\$);"
            echo "DROP TABLE _m;"
        done < "$TABLAS_FILE"
        echo "SELECT tabla, en_origen, cargadas, en_origen - cargadas AS descartadas, errores AS descartadas_por_error FROM _reporte;"
        echo "COMMIT;"
    } > "$sql_tmp"
    run_psql_file "$sql_tmp"
    rm -f "$sql_tmp"
}

case "$MODE" in
    --extract)
        bash migraciones/extraer_supabase.sh
        ;;

    --dry-run)
        echo "[migrar] === MODO DRY-RUN (no cambia nada) ==="
        for f in migraciones/1_up.sql migraciones/2a_preparar_carga.sql migraciones/2_cargar_usuarios.sql \
                 migraciones/2b_sincronizar_secuencias.sql migraciones/3_reescribir_urls.sql \
                 migraciones/4_validacion_auditoria.sql migraciones/1_down.sql "$TABLAS_FILE"; do
            if [ ! -s "$f" ]; then
                echo "[ERROR] Archivo faltante o vacío: $f" >&2
                exit 1
            fi
            echo "  [OK] $f ($(wc -l < "$f") líneas)"
        done

        echo "[migrar] Verificando ausencia de objetos exclusivos de Supabase en 1_up.sql..."
        if grep -v -E '^[[:space:]]*--' migraciones/1_up.sql | grep -E -i "\b(auth\.uid|auth\.users|storage\.objects|TO anon|TO authenticated|ROW LEVEL SECURITY|CREATE POLICY)\b"; then
            echo "[ERROR] Se detectaron objetos exclusivos de Supabase en 1_up.sql" >&2
            exit 1
        fi
        echo "  [OK] 1_up.sql libre de dependencias exclusivas de Supabase."

        if [ -d "$DATOS_DIR" ]; then
            echo "  [OK] Datos extraídos: $(find "$DATOS_DIR" -name '*.csv' | wc -l) archivo(s) CSV en ${DATOS_DIR}/"
        else
            echo "  [INFO] Aún no hay datos extraídos (${DATOS_DIR}/). Ejecuta --extract antes de --apply."
        fi

        if usar_host_psql || { command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' 2>/dev/null | grep -qx "$CONTAINER_DB"; }; then
            [ -n "$PGPASS" ] || usar_host_psql || { echo "[ERROR] Falta POSTGRES_PASSWORD en infra/.env" >&2; exit 1; }
            echo "[migrar] Probando 1_up.sql dentro de una transacción con ROLLBACK..."
            tmp="$(mktemp)"
            { echo "BEGIN;"; grep -v -E "^(BEGIN|COMMIT);" migraciones/1_up.sql; echo "ROLLBACK;"; } > "$tmp"
            run_psql_file "$tmp" >/dev/null
            rm -f "$tmp"
            echo "  [OK] 1_up.sql se ejecutó y se revirtió sin errores."
        else
            echo "  [INFO] ${CONTAINER_DB} no está activo; se omite la prueba en vivo."
        fi
        ;;

    --apply)
        echo "[migrar] === APLICANDO MIGRACIÓN EN DESTINO ==="
        if [ ! -d "$DATOS_DIR" ] || [ ! -f "$STAGING_CSV" ]; then
            echo "[ERROR] Faltan los datos extraídos (${DATOS_DIR}/ y ${STAGING_CSV})." >&2
            echo "        Ejecuta primero: ./migraciones/migrar.sh --extract" >&2
            exit 1
        fi
        if ! usar_host_psql; then
            verificar_conexion_docker
            echo "[migrar] Copiando datos extraídos al contenedor ${CONTAINER_DB}..."
            docker exec "$CONTAINER_DB" sh -c "rm -rf ${CONT_DIR} && mkdir -p ${CONT_DIR}"
            for csv in "$DATOS_DIR"/*.csv "$STAGING_CSV"; do
                MSYS_NO_PATHCONV=1 docker cp "$csv" "${CONTAINER_DB}:${CONT_DIR}/$(basename "$csv")"
            done
        fi

        echo "[migrar] 1/8 Esquema (1_up.sql)..."
        run_psql_file "migraciones/1_up.sql"

        echo "[migrar] 2/8 Preparando base vacía (2a_preparar_carga.sql)..."
        run_psql_file "migraciones/2a_preparar_carga.sql"

        echo "[migrar] 3/8 Cargando fase base (seguridad, catálogo, ventas, facturación)..."
        cargar_fase "base"

        echo "[migrar] 4/8 Sincronizando secuencias..."
        run_psql_file "migraciones/2b_sincronizar_secuencias.sql"

        echo "[migrar] 5/8 Importando cuentas (staging) y ejecutando 2_cargar_usuarios.sql..."
        run_psql_cmd -c "TRUNCATE seguridad.usuarios_staging;"
        run_psql_cmd -c "\\copy seguridad.usuarios_staging (id, email, encrypted_password, raw_user_meta_data, phone, created_at) FROM '$(ruta_datos "$STAGING_CSV")' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')"
        run_psql_file "migraciones/2_cargar_usuarios.sql"

        echo "[migrar] 6/8 Cargando fase public (pedidos, favoritos, notificaciones, ...)..."
        cargar_fase "public"

        echo "[migrar] 7/8 Reescribiendo URLs de Storage hacia /media/..."
        run_psql_file "migraciones/3_reescribir_urls.sql"

        echo "[migrar] 8/8 Sincronizando secuencias (final)..."
        run_psql_file "migraciones/2b_sincronizar_secuencias.sql"

        if [ -d "./media_export" ] && command -v docker >/dev/null 2>&1; then
            echo "[migrar] Copiando media_export/ al volumen Docker ${MEDIA_VOLUME}..."
            HOST_MEDIA="$(pwd)/media_export"
            if command -v cygpath >/dev/null 2>&1; then HOST_MEDIA="$(cygpath -w "$HOST_MEDIA")"; fi
            MSYS_NO_PATHCONV=1 docker run --rm \
                -v "${MEDIA_VOLUME}:/media" -v "${HOST_MEDIA}:/origen:ro" \
                alpine:3 sh -c "cp -a /origen/. /media/ && echo \"  [OK] \$(find /media -type f | wc -l) archivo(s) en /media\""
        else
            echo "  [INFO] Sin media_export/ o sin Docker: copia las imágenes a /media manualmente."
        fi

        echo "[migrar] Migración aplicada. Ejecuta ahora: $0 --validate"
        ;;

    --validate)
        echo "[migrar] === VALIDACIÓN Y AUDITORÍA POST-MIGRACIÓN ==="
        usar_host_psql || verificar_conexion_docker
        run_psql_file "migraciones/4_validacion_auditoria.sql"

        if command -v curl >/dev/null 2>&1; then
            echo "[migrar] Probando la API en ${API_URL}..."
            for ep in "/health" "/api/products/categories" "/api/products/marcas" "/api/products/estados"; do
                code="$(curl -s -o /dev/null -w "%{http_code}" "${API_URL}${ep}" || true)"
                echo "  GET ${ep} -> HTTP ${code:-000}"
            done
        fi
        ;;

    --rollback)
        echo "[migrar] === REVERSIÓN DE ESQUEMA EN DESTINO (1_down.sql) ==="
        usar_host_psql || verificar_conexion_docker
        run_psql_file "migraciones/1_down.sql"
        echo "[migrar] Estructura revertida en destino."
        ;;

    *)
        echo "Uso: $0 [--extract | --dry-run | --apply | --validate | --rollback]" >&2
        exit 1
        ;;
esac
