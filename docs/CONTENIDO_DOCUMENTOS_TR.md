# Contenido para completar TR-01 a TR-04 y guía de la capacitación

Entrega: lunes 7 de diciembre de 2026. Sustentación final: viernes 11.

Todo lo de las partes A y B son **datos reales medidos** entre el 5 y el 6 de diciembre: se pueden copiar tal cual.
Los resultados de TR-04 (parte E) **salen de la sesión de esta noche**: aquí solo está la estructura y cómo calcularlos. No se inventan.

---

## A. TR-02 — Plan de migración

### A.1 Tabla 2 — Validación posterior a la migración

| # | Verificación | Método | Criterio de aceptación | Resultado obtenido | Estado |
|---|---|---|---|---|---|
| 1 | Conteo de filas por tabla | `migrar.sh --validate` + reporte de carga | Filas cargadas = filas en origen − descartes justificados | 1.100 de 1.107 filas; 7 descartadas de forma controlada (6 favoritos y 1 notificación de cuentas eliminadas); 0 por error | ✅ Cumple |
| 2 | Suma de control de precios de prendas | Σ `catalogo.prendas.precio` en origen (solo lectura) y destino | Origen = destino | 239 prendas · $18.186.600 en origen y en destino | ✅ Cumple |
| 3 | Suma de control de pedidos | Σ `public.pedidos.total` (con envío) en origen y destino | Origen = destino, salvo pedidos posteriores a la extracción | Destino: 187 pedidos · $17.894.100. Origen: 188 · $17.969.100. La diferencia es 1 pedido de $75.000 creado el 05/12 a las 14:54, después de la extracción (11:58). Sin él, idénticos | ✅ Cumple |
| 4 | Muestreo aleatorio campo a campo | 20 registros al azar por tabla, comparados campo a campo | 100 % de campos iguales, salvo transformaciones previstas | Prendas 20/20 (280 campos); pedidos 20/20 (200 campos); usuarios 19/20 (240 campos). El restante solo difiere en `id_auth_supabase`: se vinculó por correo (transformación prevista en `2_cargar_usuarios.sql`) | ✅ Cumple |
| 5 | Integridad referencial | `4_validacion_auditoria.sql` | 0 llaves foráneas huérfanas | 0 en los 9 chequeos | ✅ Cumple |
| 6 | Contraseñas migradas | Hash bcrypt de `auth.users` frente a `seguridad.usuarios.password_hash` | 100 % de hashes idénticos | 23/23 hashes idénticos byte a byte: los usuarios entran con su contraseña de siempre | ✅ Cumple |
| 7 | Imágenes migradas | `GET` a cada archivo de `/media` en la API | 100 % HTTP 200 | 48/48 archivos con HTTP 200 (31 de prendas y 17 avatares) | ✅ Cumple |
| 8 | URLs reescritas | Búsqueda de URLs de Supabase Storage en el destino + `GET` a las URLs `/media` referenciadas | 0 URLs de Supabase; 100 % HTTP 200 | 0 URLs de Supabase; 18/18 URLs `/media` con HTTP 200 (las otras 456 son imágenes externas de Unsplash) | ✅ Cumple |
| 9 | Disponibilidad de la API sobre el destino | `GET /health` | HTTP 200 y `database: ok` | `{"status":"ok","database":"ok","db_backend":"postgres"}` | ✅ Cumple |

> **Nota sobre los logins:** en lugar de probar 5 inicios de sesión con contraseñas de terceros, que no deben solicitarse (Ley 1581), se compararon los hashes bcrypt de **todas** las cuentas (23/23 idénticos). Es una verificación más amplia que la muestra de 5.

### A.2 Volumen de datos migrados

| Esquema.tabla | Filas en destino |
|---|---|
| `seguridad.roles` | 4 |
| `seguridad.permisos` | 5 |
| `seguridad.rol_permisos` | 8 |
| `seguridad.usuarios` | 64 (61 perfiles + 3 cuentas sin perfil) |
| `seguridad.sanciones` | 1 |
| `catalogo.categorias` | 16 |
| `catalogo.marcas` | 19 |
| `catalogo.estados_prenda` | 6 |
| `catalogo.prendas` | 239 |
| `catalogo.imagenes_prendas` | 318 |
| `catalogo.auditoria_precios` | 22 |
| `ventas.carritos` | 18 |
| `ventas.carrito_detalle` | 19 |
| `facturacion.facturas` | 11 |
| `facturacion.factura_detalle` | 16 |
| `public.pedidos` | 187 |
| `public.favoritos` | 13 |
| `public.notificaciones` | 92 |
| `public.mensajes` | 38 |
| `public.eventos_usuario` | 7 |
| `public.seguidores` / `public.vendedor_comentarios` | 0 / 0 (sin datos en origen) |
| **Total** | **1.103 filas** |

**Otros datos de volumen:**
- Tamaño de la base de datos en el destino: **10 MB**.
- Archivos multimedia: **48 archivos, 10,8 MB**.
- Respaldo lógico comprimido (`pg_dump -F c`): **125 KB**.

### A.3 Sección 8 — Cronograma de corte

> **Fecha de corte:** por programar (fase 2). Se fijará cuando la web y la app móvil dejen de usar el SDK de Supabase y la máquina virtual de destino esté aprovisionada.
> **Ventana estimada:** 1 hora, según el ensayo del 05/12/2026: extracción, carga, validación y verificación de la API.
> **Condición durante la ventana:** se congelan las escrituras (modo mantenimiento) para que no queden registros posteriores a la extracción, como el pedido creado el 05/12 después del ensayo.
> **Criterio de reversión:** si la validación posterior no da 0 anomalías o la API no responde `/health`, se vuelve a Supabase según `migraciones/reversion_supabase.md`. Supabase permanece intacto hasta confirmar el corte.

---

## B. TR-01 — Plan de respaldo

### B.1 Tabla 3 — Simulacros de restauración (segunda fila)

| Fecha | Tipo | Respaldo usado | Resultado | Observaciones |
|---|---|---|---|---|
| 06/12/2026 | Restauración lógica desde un clon limpio del repositorio (otro directorio, como lo haría otro equipo) | `vint_2026-12-05_172539.dump` | ✅ SHA-256 OK, `pg_restore` sin errores, 23 tablas restauradas y entorno eliminado | Confirma que el procedimiento funciona fuera del equipo original: 0 archivos con finales de línea incorrectos y los `docker-compose` válidos |
| 13/12/2026 | Recuperación a un punto en el tiempo (PITR) | Respaldo base del 06/12 + WAL archivados | Programado | `infra/scripts/restaurar_pitr.sh` en un volumen Docker (en Windows, no usar carpeta compartida) |

### B.2 Copia fuera del sitio (rclone)

> La sincronización cifrada (`infra/scripts/sync_rclone.sh`, `rclone crypt`) está implementada y documentada en `infra/README.md`. Se activa al aprovisionar la VM de producción (fase 2), donde se programará diariamente a las 03:00 (después del respaldo de las 02:00). En el ensayo local no se configuró un remoto, para no subir datos personales reales a una cuenta personal.

---

## C. Guía paso a paso de la capacitación de esta noche

### C.0 Formato recomendado
- **Participantes:** 3 o 4 (compañeros, familiares o amigos). Mínimo 3.
- **Duración:** 75 minutos.
- **Lugar:** presencial, con tu portátil. El rol técnico usa tu portátil; los demás, su propio celular o computador.
  - **Si es virtual (Google Meet):** los roles web entran desde su equipo. Para el técnico, comparte tu pantalla y dale control remoto con Chrome Remote Desktop.

| Rol | Si hay 4 personas | Si hay 3 |
|---|---|---|
| A — Comprador | Persona 1 | Persona 1 |
| B — Vendedor | Persona 2 | Persona 2 |
| C — Administrador | Persona 3 (usa tu sesión de administrador en tu portátil) | Lo demuestras tú (va como "demostración guiada") |
| D — Técnico / DBA | Persona 4 (tu portátil) | Persona 3 (tu portátil) |

### C.1 Preparación (30 minutos antes)

1. **Docker:** abre Docker Desktop y espera "Engine running". En Git Bash, desde `c:\vint`:
   ```bash
   docker compose -f infra/docker-compose.yml up -d db backup
   docker compose -f infra/docker-compose.yml --profile app up -d api
   docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d
   docker ps
   ```
   📸 **Foto 1:** `docker ps` mostrando `vint_db`, `vint_backup`, `vint_api` y `vint_db_capacitacion`.
2. **Dos Google Forms** (ver sección D):
   - **Formulario 1 — Pre-test:** las 5 preguntas de D.2.
   - **Formulario 2 — Post-test y encuesta:** las mismas 5 preguntas de D.2 más la encuesta de D.1.
   - En cada formulario pide solo el **nombre** y el **rol**, sin documento ni teléfono.
   - Actívalos como **cuestionario** (Configuración → "Convertir en cuestionario") y marca las respuestas correctas, para que Forms calcule el puntaje solo.
3. **Lista de asistencia:** imprime la de D.3 o tenla en una hoja.
4. **Listas de chequeo:** pasa a cada participante por WhatsApp la de su rol (sección D.4).
5. **Sesión de administrador:** abre `vint-project.vercel.app` en tu portátil con tu cuenta de administrador.

### C.2 Desarrollo de la sesión

| Min. | Momento | Qué haces y qué dices |
|---|---|---|
| 0–5 | **Bienvenida** | "Hoy vamos a aprender a usar VINT según su rol. Usamos **cuentas de prueba** y un **entorno aislado con datos ficticios**, para no exponer datos personales reales (Ley 1581). Voy a tomar fotos de las pantallas, no de sus caras, salvo que me autoricen." Firman la asistencia con la hora de llegada |
| 5–10 | **Pre-test** | Envías el enlace del Formulario 1. Lo responden **sin ayuda**: "No importa si no saben, es para medir lo que aprendemos" |
| 10–25 | **Demostración guiada** | Muestras en tu pantalla: (1) explorar, filtrar y ver una prenda; (2) publicar una prenda; (3) comprar y cancelar; (4) el panel del vendedor y el reporte; (5) el panel de administrador; (6) en Git Bash, `docker ps`, el respaldo y el simulacro. 📸 **Foto 2:** tú explicando con la pantalla visible |
| 25–55 | **Práctica por rol** | Cada uno sigue su lista de chequeo (D.4). Tú pasas por cada puesto, **sin hacerlo por ellos**, y anotas en tu hoja qué ítems completó cada uno. 📸 **Fotos 3 a 5:** la pantalla de cada participante haciendo su tarea. **Al técnico** pídele que ejecute el simulacro con `time` (lo anota él) y no le dictes comandos: él lee la lista |
| 55–65 | **Post-test y encuesta** | Envías el enlace del Formulario 2 |
| 65–75 | **Cierre y limpieza** | El administrador (o tú) **desactiva** las cuentas de prueba creadas en la sesión. El técnico apaga el entorno: `docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v`. Preguntas, agradecimiento y hora de salida en la asistencia. 📸 **Foto 6:** grupo o asistencia firmada |

### C.3 Después de la sesión (30 minutos)
1. Descarga las respuestas de los dos formularios: pestaña **Respuestas** → icono de Sheets.
2. Calcula los indicadores (fórmulas en E.2).
3. Llena el TR-04 (parte E).
4. Guarda en `evidencias/capacitacion/`: las fotos, la asistencia escaneada o fotografiada, las capturas de los resultados de Forms y la salida del simulacro del técnico.

---

## D. Material para la sesión

### D.1 Encuesta de satisfacción (nivel 1) — Formulario 2

Escala lineal de 1 (muy en desacuerdo) a 5 (muy de acuerdo):
1. La explicación fue clara y fácil de seguir.
2. Lo que aprendí me sirve para usar VINT en mi rol.
3. El entorno de práctica funcionó bien y me permitió practicar.
4. El tiempo de la sesión fue adecuado.
5. Me siento capaz de hacer mis tareas en VINT sin ayuda.
6. (Respuesta abierta) ¿Qué mejorarías de la capacitación?

### D.2 Cuestionario pre-test y post-test (nivel 2) — Formularios 1 y 2

Selección única, 1 punto cada una. La correcta está marcada con ✔.

1. **Si un comprador cancela un pedido, ¿qué pasa con la prenda?**
   a) Se elimina del catálogo · b) **Vuelve a estar DISPONIBLE** ✔ · c) Queda vendida
2. **¿Cada cuánto se hace automáticamente el respaldo lógico de la base de datos?**
   a) Una vez al mes · b) **Todos los días a las 2:00 a. m.** ✔ · c) Solo cuando alguien lo pide
3. **¿Cómo se comprueba que un archivo de respaldo no está dañado?**
   a) Abriéndolo con el Bloc de notas · b) **Verificando su huella SHA-256** ✔ · c) Mirando el tamaño del archivo
4. **¿Por qué la capacitación usa cuentas de prueba y datos ficticios?**
   a) Porque es más rápido · b) **Para proteger los datos personales de los usuarios reales (Ley 1581)** ✔ · c) Porque la base real no funciona
5. **Un vendedor con ventas registradas incumple las normas. ¿Qué debe hacer el administrador?**
   a) Borrar la cuenta y su historial · b) **Desactivar la cuenta, conservando el historial de ventas** ✔ · c) Cambiarle la contraseña

### D.3 Lista de asistencia

**Capacitación VINT — Uso del sistema y procedimientos de respaldo (TR-03)**
Fecha: ___/12/2026 · Lugar: __________ · Facilitador: __________

| Nº | Nombre completo | Rol asignado | Hora de llegada | Hora de salida | Firma | Autoriza fotos (Sí/No) |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |

### D.4 Listas de chequeo por rol (versión para la sesión)

**Rol A — Comprador** (en `https://vint-project.vercel.app`)
- [ ] Registrarse con un correo propio de prueba (puede ser un alias tipo `nombre+vint@gmail.com`) como **comprador**.
- [ ] Explorar el catálogo y filtrar por categoría, talla, género y rango de precio.
- [ ] Abrir el detalle de una prenda.
- [ ] Agregar una prenda a favoritos y quitarla (`/favoritos`).
- [ ] Enviar un mensaje al vendedor de la prenda creada por el rol B.
- [ ] Comprar la prenda del rol B con el checkout simulado y verla en "Mis compras".
- [ ] Cancelar el pedido y comprobar que la prenda vuelve a estar disponible.

**Rol B — Vendedor** (en `https://vint-project.vercel.app`)
- [ ] Registrarse con un correo propio de prueba como **vendedor**.
- [ ] Publicar una prenda: categoría, marca (probar la opción "Otra"), talla, condición y precio.
- [ ] Subir la imagen principal y comprobar que se ve en el catálogo.
- [ ] Editar el precio y pausar o reactivar la prenda.
- [ ] Responder el mensaje del comprador.
- [ ] Revisar el panel del vendedor y descargar el reporte de ventas en PDF y en Excel.

**Rol C — Administrador** (con la sesión de administrador del facilitador)
- [ ] Buscar usuarios y filtrar por rol y estado.
- [ ] Encontrar las cuentas de prueba creadas por A y B.
- [ ] Consultar los roles y la matriz de permisos.
- [ ] Al final, **desactivar** las cuentas de prueba de la sesión.

**Rol D — Técnico / DBA** (Git Bash en el portátil, desde `c:\vint`)
- [ ] Ver el estado de los servicios: `docker ps` (deben estar `vint_db`, `vint_backup`, `vint_api` y `vint_db_capacitacion`).
- [ ] Comprobar la base aislada de capacitación:
  ```bash
  docker exec -e PGPASSWORD=vint_cap_demo_2026 vint_db_capacitacion psql -U vint_cap_user -d vint_capacitacion -c "SELECT correo, activo FROM seguridad.usuarios;"
  ```
  Deben verse solo cuentas `@vint-demo.local`, es decir, datos ficticios.
- [ ] Hacer un respaldo manual: `docker exec vint_backup sh -c "sh /respaldo.sh"`.
- [ ] Verificar la huella del respaldo:
  ```bash
  cd respaldos/logicos && sha256sum -c "$(ls -t *.sha256 | head -1)" && cd -
  ```
  Debe decir **OK**.
- [ ] Ejecutar el simulacro midiendo el tiempo: `time ./infra/scripts/simulacro_restauracion.sh`. Anotar el tiempo `real` y el número de tablas restauradas.
- [ ] Comprobar que la API responde: abrir `http://localhost:8000/health`.
- [ ] Apagar el entorno de capacitación:
  ```bash
  docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v
  ```

---

## E. TR-04 — Qué llenar después de la sesión

### E.1 Datos generales
- **Fecha de ejecución:** `[fecha de hoy]` · **Horario:** `[inicio]` – `[fin]`
- **Facilitador:** `[tu nombre]`
- **Entornos utilizados:**
  - `vint-capacitacion`: PostgreSQL 17 aislado con datos ficticios, para el rol técnico.
  - Web publicada (`vint-project.vercel.app`), con **cuentas de prueba creadas y desactivadas en la sesión**, para los roles funcionales.
  - En ningún caso se usaron cuentas ni datos personales reales.

### E.2 Cómo calcular cada indicador

| Indicador | Cómo se calcula | Dónde sale |
|---|---|---|
| **Nivel 1 — Promedio de satisfacción** | Promedio de las respuestas 1 a 5 de todos los participantes | Formulario 2, preguntas D.1 |
| **Nivel 1 — % satisfechos** | Participantes cuyo promedio personal es ≥ 4,0 ÷ total de participantes × 100 | Formulario 2 |
| **Nivel 2 — Pre-test** | Promedio del puntaje del Formulario 1 ÷ 5 × 100 | Formulario 1 (Forms da el puntaje) |
| **Nivel 2 — Post-test** | Promedio del puntaje de las 5 preguntas del Formulario 2 ÷ 5 × 100 | Formulario 2 |
| **Nivel 2 — Tasa de aprobación** | Participantes con post-test ≥ 4/5 (80 %) ÷ total × 100 | Formulario 2 |
| **Nivel 2 — Cumplimiento práctico** | Ítems de la lista de chequeo completados ÷ ítems totales × 100, por persona y en promedio | Tu hoja de observación |
| **Nivel 3 — Comportamiento** | ¿El técnico ejecutó el simulacro sin ayuda? (Sí/No). ¿El vendedor publicó correctamente sin ayuda? (Sí/No). ¿El comprador completó y canceló el pedido sin ayuda? (Sí/No) | Tu observación |
| **Nivel 4 — RTO medido** | Tiempo `real` del comando `time ./infra/scripts/simulacro_restauracion.sh` del técnico | Salida del simulacro |
| **Nivel 4 — Incidentes críticos** | Fallas que impidieron completar una tarea, en la sesión | Tu observación |

### E.3 Texto para los niveles 3 y 4 (completa los corchetes)

> **Nivel 3 — Comportamiento.** Durante la sesión se verificó la transferencia inmediata: el participante con rol técnico ejecutó el simulacro de restauración siguiendo la guía, sin asistencia del facilitador: `[Sí/No]`. El vendedor publicó una prenda con estado normalizado sin ayuda: `[Sí/No]`. El comprador completó y canceló un pedido: `[Sí/No]`. La verificación a los 7 días queda **programada para el 13/12/2026**, junto con el simulacro PITR del TR-01, y se registrará como anexo de este documento.

> **Nivel 4 — Resultados.** RTO medido en el simulacro ejecutado por el participante técnico: `[x]` segundos (objetivo del TR-01: 2 horas). Incidentes críticos durante la sesión: `[n]`. La disponibilidad de la API sobre PostgreSQL 17 se verificó con `GET /health` (`database: ok`). La reducción de errores operativos se medirá con los registros de soporte del primer mes después del corte (fase 2).

### E.4 Evidencias adjuntas (sección 4 del TR-04)
- [ ] Foto 1: `docker ps` con el entorno `vint-capacitacion` levantado.
- [ ] Salida del simulacro del técnico, con el tiempo `real` y "SHA-256: OK".
- [ ] Salida de `4_validacion_auditoria.sql` con 0 anomalías (ya está en el anexo del TR-02).
- [ ] Lista de asistencia firmada.
- [ ] Capturas de los resultados de los Formularios 1 y 2 (gráficas de Forms).
- [ ] Fotos 2 a 6 de la sesión.

---

## F. TR-03 — Texto para el documento (si te falta)

**1. Objetivo.** Capacitar a los usuarios de VINT, según su rol, en el uso del sistema y en los procedimientos técnicos de respaldo y restauración definidos en TR-01, usando un entorno seguro que no exponga datos personales reales.

**2. Población objetivo y roles.**
- Comprador.
- Vendedor.
- Administrador de plataforma.
- Administrador técnico (DBA).

**3. Metodología.**
- Sesión práctica de 75 minutos: bienvenida, pre-test, demostración guiada, práctica por rol con lista de chequeo, post-test con encuesta, y cierre con limpieza del entorno.
- Aprender haciendo: cada participante ejecuta las tareas de su rol, y el facilitador observa sin hacerlo por él.

**4. Entorno de capacitación.**
- **Entorno aislado `vint-capacitacion`:** PostgreSQL 17 en Docker, proyecto `vint-capacitacion`, puerto 5434 solo local. Se carga con `capacitacion/seed_anonimizado.sql`, que contiene solo cuentas ficticias `@vint-demo.local`.
- **Roles funcionales:** usan la web con cuentas de prueba creadas para la sesión y desactivadas al final.
- **Cumplimiento de la Ley 1581 de 2012:** no se usan datos personales reales.

**5. Listas de chequeo.** Ver sección D.4 de este archivo, o `capacitacion/TR-03_Guia_y_Listas_Chequeo.md`.

**6. Evaluación.**
- Se aplica el modelo Kirkpatrick: nivel 1 (encuesta), nivel 2 (pre-test y post-test, más cumplimiento de la lista de chequeo), nivel 3 (observación sin ayuda y seguimiento a 7 días) y nivel 4 (RTO medido e incidentes).
- Los resultados se registran en TR-04.

**7. Despliegue y limpieza del entorno.**
```bash
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d     # levantar
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v   # eliminar sin dejar datos
```
