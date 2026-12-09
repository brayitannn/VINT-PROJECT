# Guion de sustentación — Respaldo, Migración y Capacitación (TR-01 a TR-04)

**Criterio evaluado:** "En el proyecto se evidencia un plan de instalación, plan de respaldo, plan de migración y capacitación."
**Mi parte:** respaldo (TR-01), migración (TR-02) y capacitación (TR-03/TR-04). El plan de instalación lo presenta otra persona.
**Duración sugerida:** 15 minutos (5 por plan) + preguntas.

Todos los comandos se ejecutan en **Git Bash**, desde la carpeta `c:\vint`, con **Docker Desktop abierto** ("Engine running").

---

## 0. Preparación (días antes, NO en la sustentación)

### 0.1 Configuración (una sola vez)
1. Crear `infra/.env` a partir del ejemplo y llenarlo:
   ```bash
   cp infra/.env.example infra/.env
   ```
   - `POSTGRES_PASSWORD`: una contraseña larga.
   - `JWT_SECRET`: un texto aleatorio largo.
   - `SUPABASE_DB_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: de Supabase (Project Settings → Database / API).
2. Levantar la base y el servicio de respaldo:
   ```bash
   docker compose -f infra/docker-compose.yml up -d db backup
   docker ps
   ```

### 0.2 Ensayo completo (guardar evidencia de TODO)
Ejecutar una vez todo el guion y **guardar capturas** de cada salida en una carpeta `evidencias/`:

| # | Comando | Captura |
|---|---|---|
| 1 | `./migraciones/migrar.sh --extract` | `01_extraccion.png` |
| 2 | `./migraciones/migrar.sh --apply` | `02_apply_reporte.png` (la tabla cargadas/descartadas) |
| 3 | `./migraciones/migrar.sh --validate` | `03_validacion.png` |
| 4 | `docker exec vint_backup sh -c "sh /respaldo.sh"` | `04_respaldo.png` |
| 5 | `./infra/scripts/simulacro_restauracion.sh` | `05_simulacro.png` |
| 6 | Sesión de capacitación (ver sección 3) | fotos, asistencia, encuesta |

> **Plan B:** si el día de la sustentación algo falla en vivo (internet, Docker), se muestran estas capturas. Nunca llegar sin ellas.

### 0.3 El día de la sustentación (10 minutos antes)
```bash
docker compose -f infra/docker-compose.yml up -d db backup
docker compose -f infra/docker-compose.yml --profile app up -d api
docker ps                                   # vint_db, vint_backup y vint_api "healthy"
```
Tener abiertos: VS Code con el repo, Git Bash en `c:\vint`, el navegador en `http://localhost:8000/health` y la carpeta `evidencias/`.

---

## 1. Plan de respaldo — TR-01 (5 min)

**Qué decir (introducción):**
> "VINT corre sobre PostgreSQL 17 en Docker. El plan de respaldo tiene tres niveles: un respaldo lógico diario, uno físico semanal y el archivado continuo de WAL, que permite recuperar la base a un minuto exacto. Todo está automatizado y versionado en el repositorio."

**Mostrar en VS Code (30 s cada uno):**
1. `infra/docker-compose.yml`: servicio `db` (líneas del `command`: `wal_level=replica`, `archive_mode=on`, `archive_timeout=900`) y servicio `backup` con el cron `0 7 * * *` (= 2:00 a. m. hora Colombia).
2. `infra/respaldo.sh`: los 4 bloques (dump diario + SHA-256, `pg_basebackup` los domingos, comprimir imágenes, retención 7/30/28 días).

**Demostración en vivo:**
```bash
docker ps
```
> "Estos son los contenedores: la base de datos y el servicio de respaldos, que se ejecuta solo cada noche."

```bash
docker exec vint_backup sh -c "sh /respaldo.sh"
ls -la respaldos/logicos/
```
> "Lancé un respaldo manual. Aquí está el archivo `.dump` y su huella SHA-256, que sirve para comprobar que el archivo no se dañó."

```bash
cd respaldos/logicos && sha256sum -c "$(ls -t *.sha256 | head -1)" && cd -
```
Debe responder `OK`.

```bash
./infra/scripts/simulacro_restauracion.sh
```
> "Un respaldo solo vale si se puede restaurar. Este simulacro levanta una base totalmente aislada, en otro puerto, restaura el último respaldo, muestra las tablas con sus filas y al final la elimina. No toca producción."

**Cierre:**
> "También existe la restauración a un punto en el tiempo (`restaurar_pitr.sh`) y la copia cifrada fuera del equipo con rclone (`sync_rclone.sh`)."

---

## 2. Plan de migración — TR-02 (5 min)

**Qué decir (introducción):**
> "VINT nació en Supabase. El plan migra la base de datos, las cuentas con sus contraseñas y las imágenes a nuestro propio PostgreSQL 17, sin depender de un proveedor. La migración es reproducible, se puede ensayar sin cambiar nada y se puede revertir."

**Mostrar en VS Code:**
1. Carpeta `migraciones/`: los scripts numerados (`1_up`, `1_down`, `2_cargar_usuarios`, `3_reescribir_urls`, `4_validacion_auditoria`).
2. `migraciones/tablas_migracion.txt`: "aquí se define qué se migra, con qué columnas y qué filas son válidas".

**Demostración en vivo** (sobre la base que ya se migró en el ensayo):
```bash
./migraciones/migrar.sh --dry-run
```
> "El modo de prueba verifica los scripts y ejecuta la creación del esquema dentro de una transacción que se deshace: no cambia nada."

```bash
./migraciones/migrar.sh --validate
```
> "La validación compara conteos por tabla, sumas de control de precios y totales, toma una muestra aleatoria y busca relaciones rotas: deben ser cero."

Mostrar la captura `02_apply_reporte.png`:
> "Así se vio la carga: por cada tabla, cuántas filas venían de Supabase y cuántas se cargaron. Se migraron completas 21 tablas: 239 prendas con sus 318 imágenes, 187 pedidos, 11 facturas, 16 categorías, 19 marcas y 38 mensajes. Quedaron 64 usuarios: los 61 perfiles más 3 cuentas que no tenían perfil; las 23 cuentas reales conservan su contraseña. También se copiaron las 48 imágenes de Storage. Solo se descartaron 6 favoritos y 1 notificación de cuentas que ya habían sido borradas en Supabase, porque romperían la integridad, y quedan reportadas, no se pierden en silencio. La validación dio cero relaciones rotas."

Abrir en el navegador `http://localhost:8000/health`:
> "La API ya trabaja sobre PostgreSQL: responde que la base de datos está conectada."

**Opcional — contraseñas migradas** (con un usuario real que conozcas):
```bash
curl -s -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"TU_CORREO","password":"TU_CONTRASEÑA"}'
```
> "El usuario entra con su contraseña de siempre: se migró el hash bcrypt sin pedir que nadie la cambie."

**Puntos técnicos para destacar (criterio):**
- Se conservan los IDs originales para no romper relaciones.
- Cada fase corre en una transacción: si falla, se deshace sola.
- Plan de reversión documentado (`migraciones/reversion_supabase.md`): Supabase queda intacto hasta confirmar.
- **Alcance honesto:** "La fase 1 (base de datos, API e imágenes) está ejecutada. La fase 2 (que la web y la app móvil dejen el SDK de Supabase) está planificada en `docs/VERIFICACION_TR.md`."

---

## 3. Capacitación — TR-03 y TR-04 (5 min)

**Qué decir:**
> "La capacitación se hace en un entorno aislado con datos ficticios, para no exponer datos personales (Ley 1581). Está organizada por roles, cada uno con su lista de chequeo práctica, y se evalúa con el modelo Kirkpatrick."

**Mostrar:**
1. `capacitacion/TR-03_Guia_y_Listas_Chequeo.md`: las 4 listas (comprador, vendedor, administrador, técnico/DBA).
2. Levantar el entorno en vivo:
   ```bash
   docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d
   docker ps
   ```
   > "Este entorno es independiente de producción: otra base, otro puerto, datos ficticios."
3. `capacitacion/TR-04_...md` **diligenciado** + fotos, lista de asistencia y resultados de la encuesta.
   > "Así se ejecutó: N participantes, satisfacción promedio X/5, y el rol técnico realizó el simulacro de restauración sin ayuda."

**Cierre:**
```bash
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v
```

---

## 4. Preguntas probables y respuestas cortas

| Pregunta | Respuesta |
|---|---|
| ¿Cada cuánto se respalda? | Lógico diario a las 2:00 a. m., físico semanal (domingos) y WAL continuo cada 15 minutos como máximo. |
| ¿Cuánto dato se puede perder? (RPO) | Como máximo 15 minutos, gracias al archivado de WAL (`archive_timeout=900`). |
| ¿Cuánto se tarda en recuperar? (RTO) | Restaurar el dump lógico toma minutos con el tamaño actual; el simulacro lo demuestra. |
| ¿Y si se daña el disco del servidor? | Copia cifrada fuera del sitio con `rclone crypt` en Google Drive. |
| ¿Cómo se sabe que el respaldo no está corrupto? | Cada `.dump` tiene su SHA-256 y se verifica antes de restaurar. |
| ¿Qué pasa si la migración falla? | Cada fase se deshace sola; Supabase sigue intacto y existe el plan de reversión. |
| ¿Los usuarios deben cambiar la contraseña? | No: se migra el hash bcrypt tal cual. |
| ¿Por qué solo 23 usuarios tienen contraseña si hay 64? | Son las 23 cuentas reales de Supabase Auth. Los otros perfiles son datos de demostración que tampoco tenían cuenta en Supabase; se conservan porque tienen prendas asociadas. Las 2 cuentas de prueba se desactivaron, no se borraron. |
| ¿Se puede revertir la migración? | Sí: `migrar.sh --rollback` ejecuta `1_down.sql` en el destino, y Supabase nunca se modifica (solo se lee). |
| ¿Por qué se descartaron algunas filas? | Eran de cuentas ya borradas en Supabase; cargarlas rompería la integridad. Quedan reportadas. |
| ¿Por qué no está migrada la web? | Se planificó por fases para reducir el riesgo; la fase 1 (datos y API) es la base de la fase 2. |
| ¿Cómo se protegen los datos personales en la capacitación? | Se usan datos ficticios en un entorno aislado (Ley 1581). |
