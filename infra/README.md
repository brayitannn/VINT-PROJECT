# Infraestructura PostgreSQL 17 y Respaldos VINT (`TR-01`)

## Estructura
- `docker-compose.yml`: Servicios `db` (`postgres:17-alpine`, contenedor `vint_db`) con WAL archiving para PITR y `backup` (`vint_backup`) con `crond` a las `07:00 UTC` (`02:00 COT`).
- `docker-compose.simulacro.yml`: Entorno aislado para simulacros (`-p vint-simulacro`, puerto `5433`).
- `initdb/01-pg-hba.sh`: Configura `pg_hba.conf` con `scram-sha-256` para conexiones estándar y de replicación (`pg_basebackup`).
- `respaldo.sh`: Ejecuta respaldo lógico diario (`pg_dump -F c` + `.sha256`), respaldo físico semanal los domingos (`pg_basebackup -Ft -z -X stream`), respaldo diario de `/media` y retención (`7` días lógicos, `30` días media, `28` días base/WAL).
- `scripts/sync_rclone.sh`: Sincronización cifrada hacia remoto `rclone crypt` (`vint-cifrado:respaldos`) asegurando permisos `700` en `./respaldos`.
- `scripts/restaurar_logico.sh`: Validación SHA-256 y `pg_restore`.
- `scripts/restaurar_pitr.sh`: Preparación de recuperación Point-In-Time Recovery (PITR) usando `base.tar.gz` + WAL archivados.
- `scripts/simulacro_restauracion.sh`: Simulacro automatizado en proyecto aislado `vint-simulacro`.

## Valores oficiales de conexión
Todo el código (Compose, scripts de respaldo, restauración y migración) usa estos valores por defecto, definidos en `infra/.env`:

| Variable | Valor | Equivalente en los comandos de TR-01/TR-02 |
|---|---|---|
| `POSTGRES_USER` | `vint_admin` | donde el documento dice `-U vint` usar `-U vint_admin` |
| `POSTGRES_DB` | `vint_db` | donde el documento dice `-d vint` usar `-d vint_db` |
| Contenedor | `vint_db` | sin cambios |

Como `pg_hba.conf` exige `scram-sha-256` también por socket local, los comandos con `docker exec` deben pasar la contraseña:
```bash
docker exec -it -e PGPASSWORD="$POSTGRES_PASSWORD" vint_db psql -U vint_admin -d vint_db
```

## API y healthcheck
- La API (`vint_api`) está en el perfil `app`: `docker compose -f infra/docker-compose.yml --profile app up -d`.
- `GET /health` responde `200` si la base de datos contesta y `503` si no; Compose lo usa como healthcheck.

## Migración desde Supabase (TR-02)
Desde la raíz del repositorio, con `infra/.env` completo (incluidas las variables `SUPABASE_*`):
```bash
docker compose -f infra/docker-compose.yml up -d db   # base vacía
./migraciones/migrar.sh --extract    # lee Supabase (solo lectura) -> migraciones/datos/, media_export/
./migraciones/migrar.sh --dry-run    # revisa archivos y prueba 1_up.sql con ROLLBACK
./migraciones/migrar.sh --apply      # esquema + datos con IDs originales + cuentas + URLs /media
./migraciones/migrar.sh --validate   # conteos, sumas, huérfanas y /health
```
`--apply` solo funciona sobre una base vacía (lo verifica `2a_preparar_carga.sql`) y cada fase corre en una transacción: si algo falla no queda nada a medias. El reporte de carga muestra, por tabla, cuántas filas venían de Supabase y cuántas se descartaron por referencias rotas (p. ej. favoritos de cuentas borradas).

## Permisos y seguridad
En Linux/macOS, antes del primer arranque:
```bash
mkdir -p respaldos/logicos respaldos/base respaldos/media respaldos/wal
chmod 700 respaldos respaldos/logicos respaldos/base respaldos/media respaldos/wal
cp infra/.env.example infra/.env
```

## Configuración inicial de `rclone crypt` (fuera del sitio)
1. Configura el remoto base de Google Drive: `rclone config` (nombre sugerido: `gdrive-vint`).
2. Configura el remoto cifrado de tipo `crypt` llamado `vint-cifrado` apuntando a `gdrive-vint:VINT_Respaldos_Cifrados`.
3. Ejecuta sincronización manual o por cron del host:
   ```bash
   ./infra/scripts/sync_rclone.sh ./respaldos
   ```
