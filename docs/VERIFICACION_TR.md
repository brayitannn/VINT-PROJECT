# Verificación del repositorio VINT frente a TR-01, TR-02, TR-03 y TR-04

**Fecha:** 03/12/2026 · **Alcance:** solo lectura del código; no se ejecutó Docker ni hubo conexión a Supabase.

**Qué se revisó:**
- Frontend Next.js: `c:\vint`, rama `develop`, incluidos los cambios sin commit.
- API FastAPI: `api-vint/`, rama `develop`, incluidos los cambios sin commit.
- App móvil: `C:\Users\acer\vint_app_movil`, que está fuera de este repositorio.

**Importante:**
- Los documentos TR-01 a TR-04 **no están en el repositorio**. Se verificó contra el checklist de requisitos que se entregó para esta auditoría.
- `infra/`, `migraciones/`, `capacitacion/`, `api-vint/Dockerfile`, `api-vint/auth_jwt.py` y `api-vint/db_postgres.py` existen **solo en local, sin commit**.
- Los datos de producción que se citan (conteos de usuarios y prendas) vienen de una consulta de solo lectura hecha el 01/12/2026 en otra tarea, no de esta auditoría.

**Leyenda:** ✅ Implementado · ⚠️ Parcial o con error · ❌ No existe · ➖ No depende del código

---

## 1. Resumen

| Documento | ✅ | ⚠️ | ❌ | Cumplimiento* |
|---|---|---|---|---|
| **TR-01** Respaldo y recuperación | 6 | 5 | 0 | **77 %** |
| **TR-02** Migración Supabase → PostgreSQL 17 | 5 | 5 | 2 | **63 %** |
| **TR-03/04** Capacitación (parte de código) | 0 | 4 | 1 | **40 %** |

\* ✅ = 1, ⚠️ = 0,5, ❌ = 0; los ➖ no cuentan.

**Conclusión:**
- **La infraestructura de respaldos está casi completa.**
- **La migración de datos, tal como está, fallaría:** `seguridad.usuarios` se reconstruye con IDs nuevos y no coinciden con los de las prendas; ver el bug C-1.
- **La web y la app móvil siguen dependiendo de Supabase en la mayor parte de sus funciones.**

---

## 2. TR-01 — Plan de respaldo y recuperación

| # | Requisito | Estado | Evidencia (archivo:línea) | Qué falta |
|---|---|---|---|---|
| 1 | Servicio `db`: `postgres:17-alpine`, `vint_db`, `env_file`, WAL/archive, volúmenes, healthcheck | ⚠️ | `infra/docker-compose.yml:2-40` (imagen :3, nombre :4, `command` :17-32 con `wal_level=replica`, `archive_mode=on`, `archive_timeout=900`, `archive_command` exacto :26; volúmenes :13-16; `pg_isready` :33-38) | No usa `env_file: .env`: toma las variables por interpolación `${...}` (:6-10). Funciona porque Compose lee `infra/.env`, pero difiere del documento. Agrega `max_wal_senders`, `wal_keep_size` y `password_encryption` (:27-32), que no están en el documento. |
| 2 | Servicio `backup` (`vint_backup`, cron `0 7 * * *`, `crond -f`) | ✅ | `infra/docker-compose.yml:42-69` (`depends_on` healthy :46-48; montajes :56-59; cron :65; `crond -f` :67) | — |
| 3 | Volúmenes `pgdata` y `media` declarados | ✅ | `infra/docker-compose.yml:95-99` | Tienen nombre global fijo (`vint_pgdata`, `vint_media`); ver riesgo R-3. |
| 4 | Rutas relativas resuelven a carpetas reales | ✅ | `./initdb` → `infra/initdb/` existe (:16); `${RESPALDOS_DIR:-../respaldos}` → `c:\vint\respaldos` (:15, :57) | `respaldos/` aún no existe; Docker la crea en el primer arranque. |
| 5 | Script initdb con `host replication all all scram-sha-256` | ✅ | `infra/initdb/01-pg-hba.sh:22-25` | Efecto secundario: ver bug C-3. |
| 6 | `respaldo.sh`: `set -eu`, dump `-F c` + `.sha256`, `pg_basebackup` los domingos, `tar` de media, retenciones, LF, compatible con sh | ⚠️ | `infra/respaldo.sh:9`, `:30-35`, `:39-47` (`date +%u` = 7), `:50-57`, `:61-67` (7/30/28/28 días); LF hoy; sin bashismos | El contenido es correcto. Hoy está en LF, pero `core.autocrlf=true` y **no hay `.gitattributes`**: al hacer commit y clonarlo en otro equipo Windows pasará a CRLF y fallará en Alpine (R-1). |
| 7 | Copia fuera del sitio con `rclone sync ... vint-cifrado:respaldos` a las 03:00 | ⚠️ | `infra/scripts/sync_rclone.sh:33`; `infra/README.md:21-27` | No hay programación de las 03:00 (ni cron del host ni Tarea Programada de Windows). El script requiere bash y rclone en el host. |
| 8 | `.gitignore` con `.env` y `respaldos/`; `.env.example` sin secretos | ✅ | `.gitignore:34-48`; `infra/.env.example:7-9, 22, 26` (solo marcadores `CAMBIAR_...`) | `.gitignore` está modificado sin commit. |
| 9 | `GET /health` que refleje el estado de la BD | ⚠️ | `api-vint/main.py:128-141` (el endpoint está en `GET /` y hace `SELECT 1`) | No existe `/health`. Además responde **HTTP 200 aunque la BD falle** (solo cambia `status` a `degraded`), y el servicio `api` no tiene healthcheck. |
| 10 | Restauración `pg_restore --clean --if-exists` y PITR (`restore_command`, `recovery_target_time`, `recovery.signal`) | ✅ | `infra/scripts/restaurar_logico.sh:29-39`; `infra/scripts/restaurar_pitr.sh:44-49` | Ver R-5 (permisos del directorio de datos en bind mount de Windows). |
| 11 | Usuario y BD `vint` (`-U vint -d vint`) coinciden con `.env.example` | ⚠️ | `infra/.env.example:7,9` → `vint_admin` / `vint_db`; scripts con el mismo valor por defecto | **Inconsistencia documento ↔ código:** el documento usa `vint`/`vint`. Hay que unificar uno de los dos. |

---

## 3. TR-02 — Plan de migración Supabase → PostgreSQL 17

| # | Requisito | Estado | Evidencia (archivo:línea) | Qué falta |
|---|---|---|---|---|
| 12 | `1_up.sql`, `1_down.sql`, `2_cargar_usuarios.sql`, `3_reescribir_urls.sql` | ✅ | `migraciones/` (además `2b_sincronizar_secuencias.sql`, `4_validacion_auditoria.sql`, `migrar.sh`, `extraer_supabase.sh`, `rollback_a_supabase.sh`) | — |
| 13 | `1_up.sql` crea los 5 esquemas, tablas, vistas y funciones sin nada propio de Supabase | ✅ | Esquemas `1_up.sql:16-19` (+`public`); `v_catalogo_publico` :313-341; funciones :447-540. **0 coincidencias** de `auth.*`, `storage.*`, `auth.uid()`, `anon`, `authenticated`, `service_role`, RLS, `CREATE POLICY` o extensiones Supabase (solo `pgcrypto`, estándar, :13) | Queda el nombre de columna `id_auth_supabase` (:61) como residuo semántico. Faltan restricciones que sí tiene la BD actual: `ck_titulo`, `ck_condicion`, `ck_descripcion` (comparar `:139-158` con `.planeacion/Entregable 1/2. Script Restricciones.sql:19-24`). |
| 14 | `seguridad.usuarios_staging` (`id`, `email`, `encrypted_password`, `raw_user_meta_data`) | ✅ | `1_up.sql:83-90` | — |
| 15 | `2_cargar_usuarios.sql`: UUID, `lower(trim)`, hash intacto, nombre/rol, sin duplicados, sin usuarios de prueba | ⚠️ | UUID :19; `LOWER(TRIM)` :20; hash :98-99; nombre :23-32; rol :34-43 | **No unifica duplicados por correo**: dos filas con el mismo correo rompen `UNIQUE(correo)` y abortan la carga. **No excluye** `@test` ni "lorem ipsum". Bug crítico de IDs: ver C-1. |
| 16 | `3_reescribir_urls.sql` reescribe la URL de Storage → `/media/` | ✅ | `3_reescribir_urls.sql:20-53` (usa regex en lugar de `replace`; cubre `public`, `sign`, `authenticated`, quita el `?token` y abarca 4 tablas) | — |
| 17 | `1_down.sql` revierte en orden inverso y borra solo lo que crea `1_up` | ✅ | `1_down.sql:13-27` (`pedidos`, `favoritos`, `notificaciones`, `mensajes`, `seguidores`, `vendedor_comentarios`, `eventos_usuario` = `1_up.sql:215-284`) | — |
| 18 | API: JWT con `JWT_SECRET`; bcrypt compatible con `$2a$`; `get_current_user`; controles de propiedad; `DATABASE_URL`; `StaticFiles /media`; sin cliente `supabase` | ⚠️ | JWT `api-vint/auth_jwt.py:46-76`; bcrypt `:27-43` (usa `bcrypt`, **no passlib** como dice el documento); `dependencies.py:17-35` → `db_postgres.py` `get_user` (decodifica JWT y valida `activo`); propiedad `routers/products.py:97`; `config.py` `DATABASE_URL`; `main.py:116-121` `StaticFiles`; subida `routers/media.py:20-53` | Modo dual: `supabase==2.*` sigue en `requirements.txt` y hay ramas Supabase (`routers/auth.py:41-44`, `:232`). Código muerto con `create_client` en `routers/products.py:82-92`. `JWT_SECRET` tiene valor por defecto inseguro (`config.py:22`; `docker-compose.yml:84`). `POST /api/media/upload` **no exige autenticación** (`routers/media.py:20-24`). **No hay recuperación de contraseña ni verificación de correo** en modo postgres (`routers/auth.py` solo tiene `/login`, `/register`, `/me` y `/change-password`). |
| 19 | Web: sin `@supabase/*` ni `NEXT_PUBLIC_SUPABASE_*`; usa `NEXT_PUBLIC_API_URL`; login/registro por API; `next.config` admite `/media` | ⚠️ | `NEXT_PUBLIC_API_URL` `src/lib/api.ts:6`; login por API solo si `NEXT_PUBLIC_DB_BACKEND=postgres` (`src/context/AuthContext.tsx:131`, si no `:146`); registro `src/hooks/useRegister.ts:75` / `:97`; `next.config.ts:60-83` (`localhost:8000/media/**`) | **43 archivos** importan Supabase: 30 hacen `.from()` directo a la BD, 5 usan Realtime (chat y notificaciones: `ChatModal.tsx`, `ChatInboxPanel.tsx`, `Navbar.tsx`, `NotificationsContext.tsx`, `useNotifications.ts`), 2 usan Storage y 20 usan `supabase.auth`. La recuperación de contraseña (`forgot-password`, `reset-password`, `auth/confirm`) depende 100 % de Supabase Auth. Las URLs `/media/...` son relativas y la web no les antepone el host de la API (R-6). |
| 20 | Móvil: sin SDK de Supabase; `API_URL` configurable; login contra la API | ❌ | `supabase_flutter: ^2.10.0` en `vint_app_movil/pubspec.yaml:37`; URL de Supabase fija en `lib/app/data/config/app_config.dart:2-6`; login con `SupabaseService.signIn` en `lib/app/modules/auth/login/login_controller.dart:39`; token de Supabase en `lib/app/data/api/api_client.dart:49` | Solo `API_BASE_URL` es configurable (`app_config.dart:10-13`, vía `--dart-define`). Hay **27 archivos** con Supabase. La migración de la app no ha empezado. |
| 21 | `Dockerfile` de la API; servicio `api` con `depends_on: db (service_healthy)` y volumen `media` | ⚠️ | `api-vint/Dockerfile:1-20`; `infra/docker-compose.yml:71-93` (healthy :78-80; media :90-91) | El servicio `api` está en `profiles: ["app"]` (:76): `docker compose up -d` **no lo levanta** sin `--profile app`. **No hay `.dockerignore`**, así que `COPY . .` mete `api-vint/.env` (secretos) dentro de la imagen (R-4). No tiene healthcheck. |
| 22 | Validación: conteos, sumas, muestreo `ORDER BY random() LIMIT 20`, FK huérfanas, HTTP 200 de `/media` | ⚠️ | Conteos `4_validacion_auditoria.sql:12-32`; sumas :35-48; muestreo :53-63; huérfanas :65-110; URLs pendientes :111 | El muestreo usa `LIMIT 5`, no 20. **No se verifica HTTP 200** de los archivos `/media` (`migrar.sh:138-144` solo prueba endpoints de la API). |
| 23 | Modo mantenimiento en web y app para congelar escrituras | ❌ | Sin coincidencias de `mantenimiento`/`maintenance` en `src/` ni en `api-vint/` | Solo se menciona en `migraciones/reversion_supabase.md:12`. |

---

## 4. TR-03 / TR-04 — Capacitación (solo lo que depende del código)

| # | Requisito | Estado | Evidencia (archivo:línea) | Qué falta |
|---|---|---|---|---|
| 24 | `-p vint-capacitacion` / `-p vint-simulacro` sin conflicto de nombres | ⚠️ | Se evitó con archivos Compose aparte: `capacitacion/docker-compose.yml:4` (`vint_db_capacitacion`), `infra/docker-compose.simulacro.yml:4` | Si se ejecuta `docker compose -p vint-capacitacion up -d` con el compose **principal**, como dice el documento, falla por `container_name` duplicado (:4, :44, :75). Y algo peor: los volúmenes y la red tienen `name:` fijo (:96-103), así que una segunda copia **compartiría `vint_pgdata` y `vint_media` con producción** (R-3). |
| 25 | Script de respaldo **anonimizado** (Ley 1581) | ⚠️ | `capacitacion/seed_anonimizado.sql:10-120` (datos sintéticos, contraseña demo) | Es una semilla sintética, **no un script que anonimice un respaldo real**. Las imágenes que referencia (`/media/prendas/demo_*.jpg`, :86-89) no existen en el repo. |
| 26 | `docker compose ps`, `logs` y `restart api` funcionan con los nombres reales | ⚠️ | Servicios `db`, `backup` y `api` en `infra/docker-compose.yml` | En el entorno de capacitación solo existe `db_capacitacion`, así que `restart api` falla. Tampoco hay API ni web apuntando a esa BD, y el checklist de TR-03 pide login, checkout y reportes. En el compose principal, `api` requiere `--profile app`. |
| 27 | APK de pruebas apuntando a staging y URL de preview en Vercel | ⚠️ | Preview `develop` en `api-vint/config.py` (`FRONTEND_URL` por defecto); `API_BASE_URL` por `--dart-define` (`app_config.dart:10-13`) | No hay flavor ni configuración de staging en `android/app/build.gradle.kts` (`applicationId` por defecto `com.example.vint_app_movil`), ni comando de build documentado. No existe API de staging. |
| 28 | MN-02 (manual de usuario), DS-04 (manual de instalación) y guía rápida por rol | ❌ | No aparecen en el repo. Sí existen `capacitacion/TR-03_Guia_y_Listas_Chequeo.md` (listas por rol) y `capacitacion/TR-04_Evidencias_y_Metricas_Kirkpatrick.md` (plantilla) | Crear o enlazar MN-02, DS-04 y la guía rápida. |
| — | Listas de asistencia, encuestas, resultados Kirkpatrick | ➖ | Plantilla en `capacitacion/TR-04_...md` | Se diligencian tras la sesión. |

---

## 5. Bugs y riesgos encontrados

### Críticos (impiden migrar o rompen datos)
- **C-1. Los IDs de usuario no coinciden con las prendas.**
  - **Qué pasa:** `extraer_supabase.sh:198-221` **no exporta `seguridad.usuarios`**. `2_cargar_usuarios.sql` la reconstruye desde `auth.users` con `id_usuario SERIAL` nuevo (1, 2, 3...). Pero `catalogo.prendas.id_usuario` (cargada del dump) trae los IDs originales (93, 238, ...).
  - **Resultado:** la carga falla por FK (`ON_ERROR_STOP`) o asigna las prendas al dueño equivocado.
  - **Además:** en producción ~69 de 96 prendas originales pertenecían a usuarios semilla **sin cuenta en `auth.users`** (id_usuario 61-73, 89, 102). Esas prendas no se pueden cargar con este enfoque.
- **C-2. Las semillas de `1_up.sql` chocan con el dump.**
  - **Qué pasa:** `1_up.sql:111-113` inserta `marcas` 'Sin marca' (id 1) y 'Otra' (id 2). En Supabase, id 1 = Nike e id 2 = Adidas. El dump usa `--on-conflict-do-nothing` (`extraer_supabase.sh:203`), así que **descarta en silencio** Nike y Adidas.
  - **Resultado:** las prendas con `id_marca` 1 y 2 quedan con la marca equivocada.
  - **También pasa con:** `categorias` (`:99-104`, 10 semillas frente a 16 en producción) y `roles`.
- **C-3. `migrar.sh` no podrá conectarse por `docker exec`.**
  - **Qué pasa:** `01-pg-hba.sh:16` cambia las conexiones locales por socket a `scram-sha-256`. `migrar.sh:29, 38, 75, 96` ejecutan `docker exec vint_db psql -U ...` sin `PGPASSWORD`.
  - **Resultado:** con la contraseña exigida, fallan, salvo que se use `DATABASE_URL` con un `psql` instalado en el host.
- **C-4. La recuperación de contraseña deja de funcionar al cambiar a PostgreSQL.**
  - **Qué pasa:** el flujo web (`forgot-password` → `/auth/confirm` → `reset-password`) y el de la app usan Supabase Auth, que envía el correo. La API no tiene endpoint ni servicio de correo (SMTP) equivalente.

### Altos
- **R-1. Finales de línea:**
  - `core.autocrlf=true` y no hay `.gitattributes`.
  - `respaldo.sh`, `01-pg-hba.sh` y los `.sh` de `migraciones/` y `infra/scripts/` pasarán a CRLF en otros clones de Windows y fallarán en Alpine.
- **R-2. Subida de imágenes abierta:**
  - `POST /api/media/upload` no tiene autenticación (`routers/media.py:20`).
  - `user_id` lo envía el cliente y no se valida.
  - Solo se valida la extensión, no el contenido real del archivo.
  - Cualquiera puede llenar el volumen `media`.
- **R-3. Nombres globales fijos:**
  - `container_name` (`vint_db`, `vint_backup`, `vint_api`) y volúmenes y red con `name:` fijo (`infra/docker-compose.yml:96-103`).
  - Una segunda instancia con `-p` choca, o comparte datos de producción.
- **R-4. Secretos dentro de la imagen:**
  - Sin `api-vint/.dockerignore`, la imagen `vint-api` incluye `.env`, `__pycache__` y entornos virtuales.
- **R-5. Base de datos expuesta y secreto débil:**
  - `pg_hba` permite `0.0.0.0/0` (`01-pg-hba.sh:19, 25`) y el puerto 5432 se publica en todas las interfaces (`docker-compose.yml:12`).
  - `JWT_SECRET` tiene valores por defecto conocidos (`config.py:22`, `docker-compose.yml:84`).
- **R-6. Imágenes rotas en la web:**
  - La API devuelve URLs relativas `/media/...` (`routers/media.py:52`) y la web las usa tal cual (`src/app/api/prendas/upload/route.ts:33`).
  - En Vercel apuntarían al dominio de la web (404).
  - `next.config.ts` solo admite `localhost`/`127.0.0.1:8000/media`, no el host de producción de la API.

### Medios
- **Descarga de Storage incompleta:** `extraer_supabase.sh:252-255` omite las carpetas (`id is None`) y lista solo la raíz del bucket. Los archivos en subcarpetas no se descargan.
- **El simulacro puede dar falso éxito:** `simulacro_restauracion.sh:43` usa `pg_restore ... || true` y oculta los errores de restauración.
- **PITR en Windows:** extraer el respaldo en un bind mount de Windows (`restaurar_pitr.sh:32-36`) suele fallar por la validación de permisos 0700 y del propietario (uid 70) de PostgreSQL. Conviene hacerlo en un volumen de Docker o en WSL.
- **Endpoints que reflejan mal el estado:** `GET /` responde 200 aunque la BD esté caída. `POST /api/track` no tiene autenticación (el id de usuario se puede falsificar).
- **Copia de media condicionada:** `migrar.sh:114-118` solo copia `media_export/` si `vint_api` está corriendo (y requiere `--profile app`).
- **Script de ventas simuladas:** `api-vint/scripts/seed_ventas_simuladas.py:87` usa `auth.admin.list_users`, que no existe en la capa `db_postgres.py`. Solo funciona en modo Supabase.

### Inconsistencias documento ↔ código
- Usuario y BD: `vint`/`vint` en el documento; `vint_admin`/`vint_db` en el código.
- `passlib` en el documento; `bcrypt` directo en el código.
- `/health` en el documento; `GET /` en el código.
- `env_file: .env` en el documento; interpolación de variables en el código.
- `replace(...)` en el documento; `regexp_replace` en el código, que es más completo.
- Muestreo de 20 filas en el documento; 5 en el código.
- La columna `id_auth_supabase` mantiene el nombre de Supabase.

---

## 6. Plan de trabajo priorizado

### Prioridad 1 — Bloquea la sustentación (demostrar migración, respaldo y restauración)

| # | Tarea | Archivos |
|---|---|---|
| 1 | Corregir la carga de usuarios (C-1): exportar `seguridad.usuarios` conservando `id_usuario`, unir los hashes de `auth.users` por `id_auth_supabase`, conservar los usuarios semilla sin cuenta (sin hash, inactivos para login) y deduplicar por correo y excluir usuarios de prueba. | `migraciones/extraer_supabase.sh`, `2_cargar_usuarios.sql`, `1_up.sql` |
| 2 | Quitar o condicionar las semillas de `marcas`/`categorias`/`roles` en `1_up.sql` cuando se carga el dump (C-2), y agregar las restricciones que faltan (`ck_titulo`, `ck_condicion`, `ck_descripcion`). | `migraciones/1_up.sql` |
| 3 | Hacer que `migrar.sh` funcione con scram (C-3): pasar `PGPASSWORD` a `docker exec -e` o dejar `local all all trust` solo para el socket interno. | `migraciones/migrar.sh` o `infra/initdb/01-pg-hba.sh` |
| 4 | Fijar LF en los scripts. | **Nuevo** `.gitattributes` (`*.sh text eol=lf`, `*.sql text eol=lf`) |
| 5 | Agregar `GET /health` que devuelva 503 si la BD falla, más el healthcheck del servicio `api`. | `api-vint/main.py`, `infra/docker-compose.yml` |
| 6 | Unificar usuario y BD con el documento (`vint`/`vint`) o actualizar el documento. | `infra/.env.example`, `infra/docker-compose.yml`, scripts de `infra/scripts/` y `migraciones/` |
| 7 | Evitar que la imagen incluya secretos. | **Nuevo** `api-vint/.dockerignore` |
| 8 | Hacer commit de `infra/`, `migraciones/` y `capacitacion/` (hoy solo existen en local). | git |

### Prioridad 2 — Bloquea el funcionamiento en PostgreSQL

| # | Tarea | Archivos |
|---|---|---|
| 9 | Exigir autenticación en la subida a `/media` y validar el tipo real de imagen (R-2). | `api-vint/routers/media.py`, `src/app/api/prendas/upload/route.ts`, `src/app/api/avatar/route.ts` |
| 10 | Resolver las URLs `/media` contra el host de la API en web y app, y agregar ese host a `remotePatterns` y CSP (R-6). | `src/lib/` (helper nuevo), `next.config.ts`, componentes que pintan imágenes |
| 11 | Recuperación de contraseña y verificación de correo en la API (token + SMTP) y adaptar las páginas web (C-4). | `api-vint/routers/auth.py`, `api-vint/config.py`, `src/app/forgot-password`, `src/app/reset-password`, `src/app/auth/confirm` |
| 12 | Migrar los 30 archivos web con `.from()` directo a endpoints de la API, y reemplazar Realtime (chat y notificaciones) por polling o WebSocket en FastAPI. | `src/services/*`, `src/components/**`, `src/context/*`, `api-vint/routers/social.py` y routers nuevos |
| 13 | Migrar la app móvil: quitar `supabase_flutter`, login y token por la API, y Storage por `/api/media/upload`. | `vint_app_movil/pubspec.yaml`, `lib/app/data/**`, `lib/app/modules/**` |
| 14 | Modo mantenimiento (bandera en la API que bloquee escrituras, más banners en web y app). | `api-vint/main.py` (middleware), `src/app/layout.tsx`, app móvil |
| 15 | Completar la validación: muestreo `LIMIT 20` y verificación HTTP 200 de las URLs `/media`. | `migraciones/4_validacion_auditoria.sql`, `migraciones/migrar.sh` |
| 16 | Descargar Storage de forma recursiva, con subcarpetas. | `migraciones/extraer_supabase.sh` |

### Prioridad 3 — Mejoras

| # | Tarea | Archivos |
|---|---|---|
| 17 | Quitar `container_name` y el `name:` fijo de volúmenes y red, o usar override por proyecto (R-3). | `infra/docker-compose.yml` |
| 18 | Programar `sync_rclone.sh` a las 03:00 (cron o Tarea Programada de Windows) y documentarlo. | `infra/README.md`, `infra/scripts/` |
| 19 | Quitar el `|| true` del simulacro y comparar los conteos contra el origen. | `infra/scripts/simulacro_restauracion.sh` |
| 20 | Hacer `JWT_SECRET` obligatorio sin valor por defecto y publicar 5432 solo en `127.0.0.1`. | `api-vint/config.py`, `infra/docker-compose.yml`, `infra/initdb/01-pg-hba.sh` |
| 21 | Entorno de capacitación completo (API apuntando a `db_capacitacion`), script que anonimice un respaldo real e imágenes demo. | `capacitacion/docker-compose.yml`, **nuevo** `capacitacion/anonimizar_respaldo.sql`, `capacitacion/media/` |
| 22 | APK de staging (flavor o `--dart-define` documentado) y URL de API de staging. | `vint_app_movil/android/app/build.gradle.kts`, `README.md` |
| 23 | Redactar o enlazar MN-02, DS-04 y la guía rápida por rol. | `docs/` |
| 24 | Quitar código muerto de Supabase (`routers/products.py:82-92`) cuando se cierre el modo dual. | `api-vint/routers/products.py`, `requirements.txt` |

---

## 7. Estado tras las correcciones de prioridad 1 (03/12/2026)

| # | Tarea | Resultado | Cómo se verificó |
|---|---|---|---|
| 1 | Carga de usuarios con IDs originales (C-1) | ✅ `seguridad.usuarios` se exporta e importa con su `id_usuario`; `2_cargar_usuarios.sql` solo añade el hash bcrypt, vincula por correo, crea cuentas sin perfil, unifica duplicados y **desactiva** (no borra) las cuentas de prueba | Simulación en memoria con los datos reales de Supabase (solo lectura): 61 usuarios y 239 prendas cargan sin descartes |
| 2 | Semillas que chocaban con el dump (C-2) | ✅ Nuevo `2a_preparar_carga.sql`: vacía los catálogos semilla solo si la base está vacía (si no, se detiene sin borrar). Roles, marcas, categorías y estados se cargan con sus IDs de Supabase | Ídem; se confirmó que en Supabase marca 1 = Nike y existe el rol `MODERADOR` |
| 2b | Paridad de esquema | ✅ `1_up.sql`: tabla `seguridad.sanciones` (tenía datos y no se migraba), `eventos_usuario.creado_en` (antes `created_at`), regla `ck_titulo`, rol `MODERADOR`, y `pedidos.id_prenda` sin FK (en Supabase hay 11 pedidos de prendas borradas; con FK se perdían y además el vendedor no podría borrar prendas vendidas). No se replicó `ck_condicion` porque en producción hay valores `Regular` y `Aceptable` | Comparación columna a columna contra Supabase y parser de PostgreSQL 17 (pglast) |
| 2c | Carga tolerante | ✅ `migrar.sh` carga cada tabla vía tabla temporal de texto y la función `pg_temp.cargar`: convierte al tipo real, inserta solo filas válidas y reporta descartes. Fechas sin zona se interpretan en UTC | Resultado esperado: 187/187 pedidos, 13/19 favoritos (6 de cuentas borradas o con `id_prenda` UUID), 92/93 notificaciones |
| 3 | `migrar.sh` con scram (C-3) | ✅ `docker exec -e PGPASSWORD=...` con la contraseña de `infra/.env` | `bash -n` + revisión |
| 4 | Finales de línea | ✅ Nuevo `.gitattributes` (`*.sh`, `*.sql`, `*.yml`, `Dockerfile` en LF) | No altera archivos ya versionados (todos estaban en LF) |
| 5 | `GET /health` + healthcheck | ✅ `api-vint/main.py`: 200 si la BD responde, 503 si no; healthcheck del servicio `api` en Compose | TestClient de FastAPI: Supabase OK=200, Supabase caída=503, PostgreSQL OK=200, PostgreSQL caída=503; `GET /` sin cambios |
| 6 | Usuario/BD | ✅ Se mantienen `vint_admin`/`vint_db` (todo el código ya los usa) y se documenta la equivalencia en `infra/README.md`. **Hay que actualizar los comandos `-U vint -d vint` en los documentos TR-01/TR-02** | — |
| 7 | `.dockerignore` | ✅ `api-vint/.dockerignore` excluye `.env`, cachés y entornos virtuales | La API no lee ninguno de los archivos excluidos |
| 8 | Commit | ✅ `infra/`, `migraciones/`, `capacitacion/`, `.gitattributes`, `.gitignore` y este informe | — |

**Pendiente de prueba real:** no se pudo ejecutar contra un PostgreSQL 17 (no hay Docker en este equipo). Antes de la sustentación: `docker compose -f infra/docker-compose.yml up -d db` y luego `./migraciones/migrar.sh --extract`, `--dry-run`, `--apply`, `--validate`. Las tablas de `ventas` y `facturacion` no se pudieron verificar contra Supabase (su API REST no expone esos esquemas).

**Nuevo hallazgo para prioridad 2:** `DELETE /api/admin/users` borra la fila de `seguridad.usuarios`; en PostgreSQL fallará si el usuario tiene prendas o pedidos (FK). En Supabase ya fallaba para vendedores con prendas.

---

## 8. Datos por confirmar antes de implementar

1. **Usuario y BD definitivos:** ¿`vint`/`vint` (documento) o `vint_admin`/`vint_db` (código)?
2. **Usuarios semilla sin cuenta** (~15 usuarios, ~69 prendas): ¿se migran como usuarios sin login, se reasignan o se descartan?
3. **Alcance del corte:** ¿se migran web y móvil completas, o la sustentación solo exige BD, API, respaldos y restauración?
4. **Datos operativos para los documentos:** tamaño real de la BD y de Storage (MB), conteos por tabla en Supabase, URL de producción de la API (¿Render o Railway?), URL de staging, y fecha, hora y duración de la ventana de corte.
5. **Servidor de correo** para recuperar contraseña en modo PostgreSQL (Gmail SMTP, Resend, etc.).
6. **Dónde están los documentos TR-01 a TR-04** (no están en el repo), para contrastar campos `[...]` concretos.

---

## 9. Estado final antes de la sustentación (06/12/2026)

### Ejecución real (ya no es una simulación)
La migración, el respaldo y la restauración se ejecutaron en PostgreSQL 17 con Docker, en el equipo local que hace de servidor de ensayo.

| Verificación | Resultado |
|---|---|
| `migrar.sh --extract` | 21 tablas y 48 archivos de Storage (31 de prendas y 17 avatares) |
| `migrar.sh --apply` | 1.100 de 1.107 filas cargadas. 7 descartadas de forma controlada (6 favoritos y 1 notificación de cuentas borradas), 0 por error. 23 cuentas con hash bcrypt, 2 cuentas de prueba desactivadas |
| `migrar.sh --validate` | 0 llaves foráneas huérfanas y 0 URLs apuntando a Supabase. Informativos: 11 pedidos con la prenda borrada y 35 perfiles sin cuenta de Auth |
| Σ precios de prendas (origen = destino) | $18.186.600 = $18.186.600 |
| Σ total de pedidos | Origen $17.969.100 (188) frente a destino $17.894.100 (187). La diferencia es 1 pedido creado después de la extracción |
| 20 registros al azar por tabla | Prendas 20/20, pedidos 20/20, usuarios 19/20 (el restante, vinculado por correo como estaba previsto) |
| Hash bcrypt | 23/23 idénticos |
| `/media` | 48/48 archivos y 18/18 URLs referenciadas con HTTP 200 |
| Respaldo lógico, SHA-256 y simulacro de restauración | OK: 23 tablas restauradas en un entorno aislado |
| Clon limpio desde GitHub | 0 archivos con CRLF, Compose válido, `--dry-run` y simulacro OK, imagen de la API construida (ver "Instalación desde cero" en `infra/README.md`) |
| Objetos exclusivos de Supabase excluidos | 193: 8 esquemas, 3 roles, 5 extensiones, 146 GRANT, 28 políticas RLS y 3 funciones o triggers con `auth.*` |

### Errores del plan de cierre (`docs/PLAN_FIN_DE_SEMANA.md`)

| ID | Estado |
|---|---|
| E1 Vercel y recuperación de contraseña | ✅ Producción desde `main`, recuperación probada de punta a punta |
| E2 Claves filtradas en el historial | ⚠️ Las claves nuevas (`sb_publishable_` y `sb_secret_`) ya se usan en Vercel, Render, local y la app móvil. **Pendiente para después de la sustentación:** desactivar las claves *legacy* en Supabase (la `service_role` filtrada sigue activa) y renovar el token de Mercado Pago |
| E3 API de Render desactualizada | ⏳ El backend PostgreSQL está en la rama `feature/backend-postgres` de `api-vint`; se une a `develop` después de la sustentación |
| E4 Subida de imágenes sin sesión | ✅ Token obligatorio y validación de la firma de la imagen |
| E5 Base expuesta y `JWT_SECRET` débil | ✅ Puertos en `127.0.0.1`, `pg_hba` limitado a redes privadas, `JWT_SECRET` obligatorio |
| E6 Borrado de usuarios con llaves foráneas | ✅ Se desactiva en lugar de fallar |
| E7 Avatar en la vista del catálogo | ✅ |
| E8 Diferencias entre documento y código | ✅ Muestreo de 20 filas; TR-01 y TR-02 actualizados |
| E9 PITR | ⏳ Programado para el 13/12/2026 con el respaldo base del 06/12 |
| E10 Clon limpio | ✅ |

### Fase 2 (planificada, fuera del alcance de la sustentación)
- La web y la app móvil dejan el SDK de Supabase. Ya está el modo dual (`NEXT_PUBLIC_DB_BACKEND`) y el catálogo de Explorar pasa por la API.
- Recuperación de contraseña en la API, con servicio de correo.
- Reemplazo de Realtime (chat y notificaciones).
- Despliegue en una VM en la nube con el mismo `infra/docker-compose.yml` y corte con escrituras congeladas.
