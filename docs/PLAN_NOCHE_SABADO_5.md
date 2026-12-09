# Plan de la noche — sábado 5 de diciembre de 2026

Reemplaza la sección "Sábado 5" de `docs/PLAN_FIN_DE_SEMANA.md`. El domingo sigue igual.

## Estado al empezar la noche

| Hecho hoy | Evidencia |
|---|---|
| Claves nuevas de Supabase (`sb_secret_` `vint_backend` + `sb_publishable_`) en `api-vint/.env`, `infra/.env` y Vercel | Probadas: lectura y administración de usuarios OK |
| Vercel: producción desde `main` con la versión nueva | `/auth/confirm` responde en `vint-project.vercel.app` |
| Recuperación de contraseña en producción | Probada de punta a punta |
| Redirect URL de Supabase corregida | — |
| Evidencias de extracción, rollback, apply, validación, respaldo, checksum, simulacro y `docker ps` | `evidencias/` |
| TR-01 y TR-02 con anexo de evidencias, acta, mapeo, 193 objetos y tamaños | `.docx` |
| E4–E8 corregidos y probados (subida con token, puerto local, `JWT_SECRET`, borrado de usuarios, avatar, muestreo de 20) | Sin commit aún |
| La app móvil ya usa la `sb_publishable_` nueva | No necesita APK nuevo |

**Ya no hace falta esta noche:**
- **B6:** Vercel está confirmado en Ready.
- **A3:** no hay que generar un APK nuevo.

---

## Orden recomendado (≈ 4 h 30 min en total)

La capacitación es lo único que depende de otras personas, así que su hora manda. Si los participantes llegan temprano, empieza por el **bloque 3** y deja el 1 para después.

### Bloque 0 — Preparar (5 min) · Tú
- [ ] Abrir Docker Desktop y esperar **Engine running**.
- [ ] En Git Bash, desde `c:\vint`:
  ```bash
  docker compose -f infra/docker-compose.yml up -d db backup
  docker compose -f infra/docker-compose.yml --profile app up -d api
  ```
- [ ] Escribir a Claude: "listo, empezamos".

### Bloque 1 — Cerrar la llave filtrada (A · ≈ 35 min). En este orden, sin saltar pasos

| # | Paso | Quién | Tiempo |
|---|---|---|---|
| 1.1 | Render → `api-vint` → **Environment**: `SUPABASE_SERVICE_ROLE_KEY` = `sb_secret_...` y `SUPABASE_ANON_KEY` = `sb_publishable_...` (la API usa las dos) → **Save Changes**. Pasar a Claude el valor de `DB_BACKEND`, el repositorio y la rama | Jordan | 10 min |
| 1.2 | Verificar la API publicada con las claves nuevas: `/` y `/api/products/categories` | Claude | 5 min |
| 1.3 | Abrir la app móvil instalada y comprobar que carga prendas (prueba "antes") | Tú | 3 min |
| 1.4 | Supabase → **API Keys → Legacy API keys → Disable JWT-based API keys** | Tú | 2 min |
| 1.5 | Comprobar que la `service_role` filtrada ya **no** funciona (debe dar 401) y que la web y la API siguen bien | Claude | 5 min |
| 1.6 | Abrir otra vez la app móvil (prueba "después") | Tú | 3 min |

- La versión de Render que está hoy en producción **no tiene `/health`**: la prueba 1.2 usa otros endpoints.
- Si en 1.2 algo falla, **no hagas el 1.4**. Primero se corrige Render.
- Si en 1.6 la app no conecta, el APK instalado es una versión vieja y hay que compilar uno nuevo con el código actual. No afecta la sustentación.

### Bloque 2 — Supabase Auth (B7 · 3 min) · Tú
- [ ] Authentication → URL Configuration:
  - **Site URL** = `https://vint-project.vercel.app`
  - En **Redirect URLs**, que estén `https://vint-project.vercel.app/**`, `https://vint-project-*-elbrayanf022-6820s-projects.vercel.app/**` y `http://localhost:3000/**`.

### Bloque 3 — Sesión de capacitación (E14 · ≈ 2 h) · Tú y los participantes

| Momento | Qué | Tiempo |
|---|---|---|
| Antes | `docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d` y foto de `docker ps` con `vint_db_capacitacion` | 5 min |
| Inicio | Lista de asistencia (nombre, rol, firma, hora) y explicación del objetivo y de los datos ficticios (Ley 1581) | 10 min |
| Práctica | Cada participante sigue su lista de chequeo de `capacitacion/TR-03_Guia_y_Listas_Chequeo.md` | 60 min |
| | • **Técnico:** entorno aislado, respaldo y `./infra/scripts/simulacro_restauracion.sh` **sin ayuda** | |
| | • **Comprador, vendedor y administrador:** en `vint-project.vercel.app`, con **cuentas de prueba creadas en la sesión**, no cuentas reales | |
| Cierre | Encuesta de Google Forms y fotos | 15 min |
| Después | `docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v` | 2 min |
| Después | **Llenar TR-04**: Kirkpatrick nivel 1 (promedio de la encuesta), nivel 2 (% de ítems cumplidos), nivel 3 (el técnico hizo el simulacro solo; seguimiento a 30 días), nivel 4 (indicadores planificados) | 30 min |

### Bloque 4 — Completar la Tabla 2 y la sección 8 del TR-02 (C8–C12 · ≈ 45 min)

| # | Paso | Quién | Tiempo |
|---|---|---|---|
| 4.1 | **C9:** Σ `catalogo.prendas.precio` y Σ del total de pedidos con envío en Supabase (solo lectura), comparados con el destino ($18.186.600 y $17.894.100) | Claude | 5 min |
| 4.2 | **C10:** 20 registros al azar comparados campo a campo, origen contra destino | Claude | 10 min |
| 4.3 | **C11:** login. Ver la nota de abajo | Claude + Tú | 10 min |
| 4.4 | **C12:** las 48 URL de `/media` responden HTTP 200 | Claude | 5 min |
| 4.5 | Pasar los resultados a la Tabla 2 | Tú | 10 min |
| 4.6 | **C8:** sección 8, cronograma de corte: "Por programar (fase 2): se fija cuando la web y la app dejen de usar el SDK de Supabase y la VM esté aprovisionada". Incluir duración estimada de la ventana (≈ 1 h, según el ensayo) y el criterio de reversión | Tú | 5 min |

**Nota sobre C11 (login de 5 usuarios reales):** no tenemos las contraseñas de otros usuarios, y no deben pedirse. Propuesta honesta para la Tabla 2:
- **Verificación automática:** Claude compara el hash bcrypt de las **23 cuentas** en origen y destino; deben ser idénticos. Es más fuerte que probar 5 logins.
- **Prueba funcional:** login real de **tu** cuenta contra la API local. Usa la contraseña que tenías cuando corriste el último `--extract`: si cambiaste la contraseña en la prueba de recuperación después de extraer, en la base local sigue la anterior.
- En el documento: "5 usuarios" → "23 cuentas verificadas por hash + 1 login funcional".

**C9–C12 no te necesitan.** Claude los puede hacer en cualquier momento, incluso ahora mismo, y dejarte los resultados listos para copiar.

### Bloque 5 — Simulacro PITR (D13 · decisión)

**Recomendación: dejarlo programado para el 13/12**, como dice el TR-01.
- Es un procedimiento largo y en Windows tiene un riesgo conocido: los permisos del directorio de datos. No conviene gastar la noche en eso.
- En la sustentación se presenta como "programado, con respaldo base del 06/12". Es coherente con el plan.
- **Solo si sobra tiempo** al final de la noche, Claude lo intenta con un límite de 45 min. Si sale, adelantas la fecha en el TR-01; si no, queda el 13/12.

### Bloque 6 — Coordinación (E15 · 10 min, en cualquier rato) · Tú
- [ ] Mensaje al compañero del plan de instalación: destino = **VM en la nube con Docker** (mismo `infra/docker-compose.yml`: `db`, `backup` y `api`); nombres `vint_admin` / `vint_db`; base publicada solo en `127.0.0.1`; `JWT_SECRET` obligatorio en `infra/.env`.

### Bloque 7 — Guardar el código de hoy (10 min) · Claude
- [ ] Commit de E4–E8, del guion y de los planes, y push a **`develop`** (Vercel lo publica como Preview).
- [ ] **No tocar `main` hasta después del lunes**: producción ya funciona y no hace falta arriesgarla.
- [ ] **Subir `api-vint` a Render: recomiendo dejarlo para después del lunes.** La sustentación usa la API local, y cambiar la API publicada dos días antes es un riesgo sin beneficio. Si aun así quieres hacerlo esta noche, Claude primero la prueba en modo Supabase, y tú confirmas antes del push.

---

## Resumen de tiempos

| Bloque | Tiempo | Depende de |
|---|---|---|
| 0 Preparar | 5 min | — |
| 1 Cerrar la llave filtrada | 35 min | Jordan (Render) |
| 2 Supabase Auth | 3 min | — |
| 3 Capacitación + TR-04 | 2 h | Participantes |
| 4 Tabla 2 y sección 8 del TR-02 | 45 min | — (Claude puede adelantar C9–C12) |
| 5 PITR | 0 (o 45 min opcionales) | — |
| 6 Coordinación | 10 min | Compañero de instalación |
| 7 Commit | 10 min | — |
| **Total** | **≈ 3 h 50 min** (+ 45 min si se hace el PITR) | |
