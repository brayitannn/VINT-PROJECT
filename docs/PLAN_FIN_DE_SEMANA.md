# Plan de cierre — viernes 4 a domingo 6 de diciembre

**Meta:** el lunes 7 presentar respaldo (TR-01), migración (TR-02) y capacitación (TR-03/TR-04) con evidencia real, sin errores abiertos que puedan salir en vivo.

**Quién hace qué:**
- **Tú:** lo que requiere tus cuentas (Vercel, Supabase, Render, Mercado Pago), personas o documentos.
- **Claude:** código, pruebas y verificación.

Marca cada casilla al terminar.

---

## Errores que vamos a cerrar

| ID | Error | Arreglo | Día | Quién |
|---|---|---|---|---|
| E1 | Los despliegues de Vercel fallan (faltan variables de entorno) y por eso recuperar contraseña no funciona en el sitio publicado | Variables en Vercel + Redeploy | Vie | Tú, y Claude verifica |
| E2 | La clave `service_role` de Supabase y el token de Mercado Pago quedaron en el historial de GitHub | Regenerarlas y actualizar Vercel y los `.env` | Vie | Tú |
| E3 | La API de Render es una versión vieja: no tiene `/health` ni `/api/catalogo`, y todo el backend PostgreSQL de `api-vint` está sin subir | Probar `api-vint` en modo Supabase y subirlo | Sáb | Claude, y tú confirmas Render |
| E4 | `POST /api/media/upload` acepta archivos sin iniciar sesión y solo revisa la extensión (R-2) | Exigir token y validar que sea una imagen real | Vie | Claude |
| E5 | Base de datos publicada en todas las interfaces y `JWT_SECRET` con valor por defecto conocido (R-5) | Publicar solo en `127.0.0.1` y hacer obligatorio `JWT_SECRET` | Vie | Claude |
| E6 | `DELETE /api/admin/users` falla con PostgreSQL si el usuario tiene prendas o pedidos | Desactivar el usuario en vez de borrarlo, o responder un error claro | Vie | Claude |
| E7 | La vista `v_catalogo_publico` de PostgreSQL no trae el avatar del vendedor | Agregar `avatar_vendedor` a la vista | Vie | Claude |
| E8 | Documento ↔ código: `vint`/`vint`, `passlib`, muestreo de 20 filas, `/health` | Muestreo de 20 en el código; el resto se corrige en los documentos | Vie | Claude (código) / Tú (documentos) |
| E9 | La restauración a un punto en el tiempo (PITR) nunca se ha probado en Windows | Probarla en un volumen de Docker | Sáb | Claude |
| E10 | No se ha probado que el repositorio funcione en un clon limpio (finales de línea, archivos faltantes) | Clonar en otra carpeta y correr todo | Dom | Claude |

**Planificado, no se hace este fin de semana** (se presenta como fase 2, ya documentada en `docs/VERIFICACION_TR.md`):
- Recuperar contraseña en modo PostgreSQL (C-4): hace falta un servicio de correo.
- El resto de la web y la app móvil sin Supabase, incluidos el chat en tiempo real y el modo mantenimiento.
- Nombres de contenedor fijos (R-3) y programar `rclone`.

---

## Viernes 4 — Dejar todo desplegado y sin errores de seguridad

> **Estado (sábado 5):** el viernes se hizo el sábado 5 en la mañana, con la guía `docs/PASOS_PENDIENTES_VIERNES.md`.
> - **Hecho:**
>   - Claves nuevas de Supabase.
>   - Vercel en producción desde `main`.
>   - Recuperación de contraseña probada en producción.
>   - URLs de Supabase.
>   - E4–E8 corregidos y probados.
>   - Evidencias en `evidencias/`.
>   - TR-01 y TR-02 actualizados.
>   - Guion con cifras reales.
> - **Pasa a la noche del sábado:** Render y desactivar las claves *legacy*. Mercado Pago quedó fuera por decisión del equipo.

### Mañana: Tú (≈45 min). Hazlo primero: lo demás depende de esto
- [ ] **E2 — Regenerar claves.**
  - Supabase → Project Settings → API Keys.
    - Si usas las claves nuevas (`sb_secret_...`): crea una nueva clave secreta y revoca la vieja.
    - Si usas las *legacy* (JWT): al rotar el JWT secret cambian **también** la `anon` y la `service_role`. Actualiza las dos en todos lados.
  - Mercado Pago → Tus integraciones → Credenciales → renovar el Access Token.
  - Pon los valores nuevos en `api-vint/.env` y avísame para actualizar `infra/.env`.
- [ ] **E1 — Vercel → Settings → Environment Variables** (marca *Production* y *Preview*):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `NEXT_PUBLIC_API_URL` = `https://api-vint.onrender.com`
  - `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY`
  - `MERCADOPAGO_ACCESS_TOKEN`
  - **No** agregues `NEXT_PUBLIC_DB_BACKEND`.
- [ ] Vercel → Settings → Git → **Production Branch = `main`** → Deployments → **Redeploy**.
- [ ] Supabase → Authentication → URL Configuration:
  - **Site URL:** `https://vint-project.vercel.app`
  - **Redirect URLs:**
    - `https://vint-project.vercel.app/**`
    - `https://vint-project-*-elbrayanf022-6820s-projects.vercel.app/**`
    - `http://localhost:3000/**`
- [ ] Render → servicio de la API → **Environment**: anota de qué **rama** despliega y confirma que `DB_BACKEND` no esté en `postgres`. Se necesita para el sábado.

### Mañana y tarde: Claude
- [ ] Verificar que el despliegue de Vercel quede en verde y que `/auth/confirm` exista en producción.
- [ ] Prueba de punta a punta de recuperar contraseña en producción (tú recibes el correo y cambias la clave).
- [ ] E4 — Autenticación y validación del tipo de archivo en la subida de imágenes.
- [ ] E5 — `docker-compose.yml`: puerto en `127.0.0.1` y `JWT_SECRET` obligatorio.
- [ ] E6 — Borrado de usuarios seguro en PostgreSQL.
- [ ] E7 y E8 — Vista con `avatar_vendedor` y muestreo de 20 filas en la validación.
- [ ] Probar que el entorno de capacitación levante (`capacitacion/docker-compose.yml`) y dejarlo listo para el sábado.
- [ ] Actualizar `docs/GUION_SUSTENTACION.md` con las cifras reales de la migración.

### Tarde: Tú (≈2 h)
- [ ] **Capturas** en una carpeta `evidencias/`. Comandos en Git Bash desde `c:\vint`, con Docker abierto:

  | Archivo | Comando |
  |---|---|
  | `00_dry_run.png` | `./migraciones/migrar.sh --dry-run` |
  | `01_extraccion.png` | `./migraciones/migrar.sh --extract` |
  | `02_apply_reporte.png` | Usa la salida de `--apply` que ya se ejecutó (no lo repitas: la base ya tiene datos). Si te hace falta, pídeme que lo rehaga sobre una base limpia. |
  | `03_validacion.png` | `./migraciones/migrar.sh --validate` |
  | `03b_health.png` | Navegador en `http://localhost:8000/health` |
  | `04_respaldo.png` | `docker exec vint_backup sh -c "sh /respaldo.sh"` y `sha256sum -c` |
  | `05_simulacro.png` | `./infra/scripts/simulacro_restauracion.sh` |

- [ ] **Documentos TR-01 y TR-02** (E8):
  - `-U vint -d vint` → `-U vint_admin -d vint_db`
  - `passlib` → `bcrypt`
  - Endpoint de salud: `GET /health`
  - Cifras reales de la migración (sección "Resultados")
- [ ] **Convocar la capacitación del sábado:** 3 o 4 personas (compañeros o familia), con hora y lugar. Prepara la encuesta en Google Forms con preguntas de satisfacción de 1 a 5 (nivel 1 de Kirkpatrick).

---

## Sábado 5 — Capacitación y API en producción

> **⚠️ Esta sección fue reemplazada por [`docs/PLAN_NOCHE_SABADO_5.md`](PLAN_NOCHE_SABADO_5.md)**, que tiene el orden y los tiempos de la noche del sábado 5. Ese plan suma Render y las claves *legacy*, la Tabla 2 del TR-02 y la decisión sobre PITR. La API de Render se cambia después del lunes. Lo que sigue se deja como referencia.

### Mañana: Tú (≈2–3 h). Sesión de capacitación
- [ ] Levantar el entorno aislado: `docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d`.
- [ ] Asignar un rol a cada participante (comprador, vendedor, administrador, técnico) y entregar su lista de chequeo de `capacitacion/TR-03_Guia_y_Listas_Chequeo.md`.
- [ ] El "técnico" ejecuta el simulacro de restauración siguiendo la guía, sin ayuda.
- [ ] Evidencia:
  - Lista de asistencia firmada.
  - Fotos.
  - Listas de chequeo marcadas.
  - Encuesta respondida.
- [ ] Apagar: `docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v`.

### Tarde: Tú (≈1 h)
- [ ] **Llenar TR-04** con datos reales:
  - **Nivel 1 (reacción):** satisfacción promedio de la encuesta.
  - **Nivel 2 (aprendizaje):** % de ítems de las listas de chequeo cumplidos.
  - **Nivel 3 (comportamiento):** el técnico hizo el simulacro sin ayuda; seguimiento planificado a 30 días.
  - **Nivel 4 (resultados):** indicadores planificados (tiempo de restauración, incidentes).

### Claude
- [ ] **E3 — API en Render:**
  1. Probar tu `api-vint` sin subir en **modo Supabase** contra los endpoints que usa la web.
  2. Hacer commit en una rama y subirla a la rama de Render solo cuando todo responda igual. Tú confirmas antes del push.
  3. Verificar `https://api-vint.onrender.com/health` y `/api/catalogo`.
- [ ] **E9 — PITR:** probar `infra/scripts/restaurar_pitr.sh` en un volumen de Docker. Si funciona, captura `06_pitr.png`. Si no, queda documentado como procedimiento.
- [ ] Opcional, si sobra tiempo: fase 2 de tienda y perfil público del vendedor (lectura por la API, apagada por defecto).

---

## Domingo 6 — Ensayo y cierre

### Mañana: Tú con el equipo (≈2 h)
- [ ] Reunión con quien presenta el **plan de instalación**: mismos nombres (`vint_admin`, `vint_db`, puerto, `infra/docker-compose.yml`, `infra/.env.example`) y orden de la presentación.
- [ ] **Ensayo 1** con cronómetro: 15 min, siguiendo `docs/GUION_SUSTENTACION.md`. Anota dónde te trabas.
- [ ] **Ensayo 2**, practicando también las respuestas de la sección 4 del guion.

### Tarde: Claude
- [ ] **E10 — Clon limpio:**
  1. Clonar el repositorio en otra carpeta.
  2. Levantar `db` y `backup`.
  3. Correr `--dry-run`, respaldo y simulacro.

  Esto confirma que funciona en otro equipo, como el de quien instala.
- [ ] Revisión final:
  - Todo con commit.
  - `develop` → `main`.
  - Vercel en verde y Render en verde.
  - Recuperar contraseña probado en producción.
- [ ] Actualizar `docs/VERIFICACION_TR.md` con el estado final.

### Noche: Tú (≈30 min)
- [ ] Carpeta `evidencias/` completa: capturas 00–06, fotos, asistencia, encuesta.
- [ ] Documentos TR-01 a TR-04 exportados en PDF.
- [ ] **Plan B:** las capturas y los PDF en una USB y en Google Drive, por si falla el equipo o internet.
- [ ] Portátil cargado.

---

## Lunes 7 — Antes de entrar (15 min antes)

```bash
# 1. Abrir Docker Desktop y esperar "Engine running"
# 2. En Git Bash, desde c:\vint:
docker compose -f infra/docker-compose.yml up -d db backup
docker compose -f infra/docker-compose.yml --profile app up -d api
docker ps            # vint_db (healthy), vint_backup, vint_api (healthy)
```

Tener abiertos:
- VS Code con el repositorio.
- Git Bash en `c:\vint`.
- Navegador en `http://localhost:8000/health` y `https://vint-project.vercel.app`.
- La carpeta `evidencias/`.
- `docs/GUION_SUSTENTACION.md`.
