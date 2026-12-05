# Pasos pendientes del viernes — para hacer hoy sábado 5

Solo lo que te toca a ti, en orden. Marca cada casilla al terminar.
Cuando veas **📣 Avísame**, escríbeme en el chat antes de seguir.

Tiempo total aproximado: **2 h 30 min**.

---

## Bloque 1 — Preparar (5 min)

- [ok] **1.1** Abre **Docker Desktop** y déjalo arrancando. Debe terminar en **"Engine running"**, abajo a la izquierda.
- [ok] **1.2** Abre **Git Bash** y entra a la carpeta del proyecto:
  ```bash
  cd /c/vint
  ```
- [ ] 📣 **Avísame "Docker listo".** Yo pruebo los arreglos nuevos (subida de imágenes, borrado de usuarios, vista del catálogo) mientras tú sigues con el bloque 2.

---

## Bloque 2 — Regenerar las claves de Supabase (10 min)

La clave `service_role` actual quedó en el historial de GitHub y da acceso total a la base, así que hay que cambiarla.

- [ok] **2.1** Entra a **supabase.com/dashboard** → tu proyecto VINT.
- [ok] **2.2** Ve a **Project Settings** (engranaje, abajo a la izquierda) → **JWT Keys**. En algunas versiones aparece como "API" → "JWT Settings".
- [ok] **2.3** En **Legacy JWT secret**, pulsa **Change legacy JWT secret** (o "Generate new secret") y confirma.
- [ok] **2.4** Ve a **Project Settings → API Keys → pestaña "Legacy API keys"**.
- [ok] **2.5** Copia en un bloc de notas temporal:
  - la nueva clave **`anon`** (`public`);
  - la nueva clave **`service_role`** (`secret`);
  - la **Project URL**: está en Project Settings → API, con la forma `https://xxxx.supabase.co`.

Al cambiar las claves:
- Todos los usuarios tendrán que iniciar sesión de nuevo.
- La app móvil no se conectará hasta que le pongas la `anon` nueva. No afecta la sustentación.

---

## Bloque 3 — Actualizar el archivo local de la API (2 min)

- [ok] **3.1** En VS Code abre **`api-vint/.env`**.
- [ok] **3.2** Reemplaza el valor de **`SUPABASE_ANON_KEY=`** por la `anon` nueva.
- [ok] **3.3** Reemplaza el valor de **`SUPABASE_SERVICE_ROLE_KEY=`** por la `service_role` nueva.
- [ok] **3.4** Guarda con **Ctrl+S**.
- [ok] 📣 **Avísame "claves listas".** Yo las copio a `infra/.env` sin mostrarlas y compruebo que funcionen.

---

## Bloque 4 — Render, la API publicada (10 min)

- [ ] **4.1** Entra a **dashboard.render.com** → servicio de la API (**api-vint**).
- [ ] **4.2** Menú **Environment**:
  - cambia **`SUPABASE_ANON_KEY`** por la nueva;
  - cambia **`SUPABASE_SERVICE_ROLE_KEY`** por la nueva;
  - pulsa **Save Changes**. Render se redespliega solo, en 2 a 5 minutos.
- [ ] **4.3** Mira si existe la variable **`DB_BACKEND`** y anota su valor. Debe ser `supabase` o no existir.
- [ ] **4.4** Menú **Settings → Build & Deploy**: anota el **Repository** y el **Branch** desde los que despliega.
- [ ] 📣 **Avísame** el valor de `DB_BACKEND`, el repositorio y la rama. Lo necesito para subir la API esta noche.

---

## Bloque 5 — Vercel, la web publicada (15 min)

- [ok] **5.1** Entra a **vercel.com** → proyecto **vint-project** → **Settings → Environment Variables**.
- [ok] **5.2** Agrega estas 4 variables. En cada una marca **Production** y **Preview** y pulsa **Save**.

  | Key | Value |
  |---|---|
  | `NEXT_PUBLIC_SUPABASE_URL` | La Project URL (`https://xxxx.supabase.co`) |
  | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | La `anon` **nueva** |
  | `SUPABASE_SERVICE_ROLE_KEY` | La `service_role` **nueva** |
  | `NEXT_PUBLIC_API_URL` | `https://api-vint.onrender.com` |

  ⚠️ **No** agregues `NEXT_PUBLIC_DB_BACKEND`.
- [ok] **5.3** **Settings → Git → Production Branch:** comprueba que diga **`main`**. Si no, cámbialo y guarda.
- [ok] **5.4** **Deployments** → el primero de la lista → botón **⋯** → **Redeploy** → **Redeploy**.
- [ ] **5.5** Espera a que diga **Ready** (2 a 4 minutos). Si dice **Error**, no sigas.
- [ ] 📣 **Avísame "Vercel listo" o "Vercel con error".** Yo verifico desde aquí.

---

## Bloque 6 — Supabase: adónde lleva el correo de recuperación (5 min)

- [ok] **6.1** En Supabase → **Authentication → URL Configuration**.
- [ok] **6.2** **Site URL:** `https://vint-project.vercel.app` → **Save**.
- [ok] **6.3** En **Redirect URLs** pulsa **Add URL** y agrega estas 3, una por una:
  ```
  https://vint-project.vercel.app/**
  https://vint-project-*-elbrayanf022-6820s-projects.vercel.app/**
  http://localhost:3000/**
  ```
- [ok] **6.4** Borra las URLs viejas que no estén en esta lista, si las hay.
- [ok] **6.5** Borra del bloc de notas las claves copiadas en el bloque 2.

---

## Bloque 7 — Probar recuperar contraseña en producción (5 min)

Hazlo **solo después** de que yo confirme que Vercel quedó bien.

- [ ] **7.1** Abre `https://vint-project.vercel.app/forgot-password` y escribe tu correo.
- [ ] **7.2** Abre el correo de Supabase **en el mismo navegador** y haz clic en el enlace.
- [ ] **7.3** Debe abrir **/reset-password**. Escribe la nueva contraseña y guarda.
- [ ] **7.4** Inicia sesión en `/login` con la contraseña nueva.
- [ ] 📣 **Avísame si funcionó.** Si algo falla, dime en qué paso y qué mensaje salió.

---

## Bloque 8 — Capturas de evidencia (40 min)

Hazlo cuando yo te confirme que terminé las pruebas del bloque 1.

- [ ] **8.1** Crea la carpeta **`c:\vint\evidencias`**.
- [ ] **8.2** En Git Bash, desde `c:\vint`, levanta los servicios:
  ```bash
  docker compose -f infra/docker-compose.yml up -d db backup
  docker compose -f infra/docker-compose.yml --profile app up -d api
  docker ps
  ```
- [ ] **8.3** Ejecuta cada comando y toma la captura con **Win + Shift + S**:

  | # | Comando | Guardar como |
  |---|---|---|
  | 1 | `./migraciones/migrar.sh --dry-run` | `00_dry_run.png` |
  | 2 | `./migraciones/migrar.sh --extract` | `01_extraccion.png` |
  | 3 | `./migraciones/migrar.sh --rollback` | `02a_rollback.png` |
  | 4 | `./migraciones/migrar.sh --apply` (sube en la terminal hasta las tablas de "cargadas / descartadas"; pueden ser 2 capturas) | `02_apply_reporte.png` |
  | 5 | `./migraciones/migrar.sh --validate` | `03_validacion.png` |
  | 6 | Navegador: `http://localhost:8000/health` | `03b_health.png` |
  | 7 | `docker exec vint_backup sh -c "sh /respaldo.sh"` | `04_respaldo.png` |
  | 8 | `cd respaldos/logicos && sha256sum -c "$(ls -t *.sha256 \| head -1)" && cd -` (debe decir **OK**) | `04b_checksum.png` |
  | 9 | `./infra/scripts/simulacro_restauracion.sh` | `05_simulacro.png` |

  El orden importa: el **3 (rollback)** borra la base migrada y el **4 (apply)** la vuelve a crear.

---

## Bloque 9 — Corregir los documentos TR-01 y TR-02 (30 min)

- [ ] **9.1** En Word, usa **Ctrl+H** (Buscar y reemplazar) en ambos documentos:

  | Buscar | Reemplazar por |
  |---|---|
  | `-U vint -d vint` | `-U vint_admin -d vint_db` |
  | `passlib` | `bcrypt` |
  | `env_file: .env` | `variables de infra/.env interpoladas en docker-compose.yml` |

- [ ] **9.2** Donde mencione el endpoint de salud de la API, que diga **`GET /health`**.
- [ ] **9.3** Donde diga que el muestreo es de 20 filas, déjalo así: el código ya muestra 20.
- [ ] **9.4** En TR-02 agrega una sección **"Resultados de la ejecución"** con este texto:

  > La migración se ejecutó el 3 de diciembre de 2026 desde Supabase hacia PostgreSQL 17 en Docker.
  > - Se migraron 21 tablas: 239 prendas, 318 imágenes de prendas, 187 pedidos, 11 facturas, 18 carritos, 16 categorías, 19 marcas, 38 mensajes y 92 notificaciones.
  > - Quedaron 64 usuarios: 61 perfiles y 3 cuentas que no tenían perfil. Las 23 cuentas reales conservaron su contraseña (hash bcrypt) y se desactivaron 2 cuentas de prueba.
  > - Se copiaron 48 archivos de Storage al volumen `/media`.
  > - Se descartaron y reportaron 6 favoritos y 1 notificación que pertenecían a cuentas ya eliminadas en Supabase.
  > - La validación posterior encontró 0 relaciones rotas y 0 URLs apuntando a Supabase.

- [ ] **9.5** Guarda ambos documentos.

---

## Bloque 10 — Dejar lista la capacitación de esta noche (15 min)

- [ ] **10.1** Confirma por WhatsApp a **3 o 4 personas**, con hora. Cada una tendrá un rol: comprador, vendedor, administrador o técnico.
- [ ] **10.2** Crea un **Google Forms** "Evaluación capacitación VINT" con estas preguntas (escala 1 a 5):
  1. ¿Qué tan clara fue la explicación?
  2. ¿Qué tan útil fue lo aprendido para usar VINT?
  3. ¿Qué tan seguro te sientes para hacer tus tareas en VINT sin ayuda?
  4. ¿Qué tan adecuado fue el tiempo de la sesión?
  5. (Abierta) ¿Qué mejorarías?
- [ ] **10.3** Imprime o ten en el celular una **lista de asistencia**: nombre, rol, firma y hora.

---

## Resumen de avisos 📣

| Cuándo | Qué me dices |
|---|---|
| Bloque 1 | "Docker listo" |
| Bloque 3 | "claves listas" |
| Bloque 4 | Valor de `DB_BACKEND`, repositorio y rama de Render |
| Bloque 5 | "Vercel listo" o "Vercel con error" |
| Bloque 7 | Si la recuperación de contraseña funcionó |

Esta noche seguimos con el **sábado** del plan principal (`docs/PLAN_FIN_DE_SEMANA.md`): sesión de capacitación, llenar TR-04 y subir la API a Render.
