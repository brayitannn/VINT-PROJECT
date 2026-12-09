# Guía de capacitación y listas de chequeo (`TR-03`)

**Sesión única, presencial, de 75 minutos, con 4 roles.** Fecha: **06/12/2026** · Participantes: **4** (2 compradores, 1 vendedor, 1 técnico) · Facilitador: `[nombre]`

| Rol | Quién lo ejecuta | Dónde | Datos |
|---|---|---|---|
| A — Comprador | 2 participantes (comprador 1 y comprador 2) | Web de producción `vint-project.vercel.app` | Solo cuentas de prueba creadas para la sesión y desactivadas al final |
| B — Vendedor | 1 participante | Web de producción `vint-project.vercel.app` | Solo cuentas de prueba creadas para la sesión y desactivadas al final |
| C — Administrador (incluye operador / soporte) | **El facilitador lo demuestra** con su sesión de administrador | Web de producción, panel `/dashboard/admin` | Solo se buscan y se muestran las cuentas de prueba de la sesión |
| D — Técnico / DBA | 1 participante | Entorno aislado `vint-capacitacion` (Docker, solo local) | Datos ficticios `@vint-demo.local` |

**Por qué hay estas reglas (Ley 1581 de 2012):**
- La web `vint-project.vercel.app` es **producción**: sigue conectada a Supabase con datos reales.
- El *preview* de Vercel usa las mismas variables de entorno, así que **también apunta a datos reales**. No sirve como staging con datos ficticios.
- Por eso los roles A y B solo usan cuentas de prueba, el rol C lo demuestra el facilitador sin mostrar el listado completo de usuarios y solo el rol D trabaja con datos ficticios.
- El rol **Operador / soporte** se une con Administrador porque no hay quién lo cubra por separado.

**Marca común de las cuentas de prueba:**
- Todos los correos de prueba llevan `+vintcap`, por ejemplo `juan.perez+vintcap@gmail.com`. Gmail entrega ese correo en la bandeja normal del participante.
- El nombre de la cuenta empieza por `Prueba Cap`.
- Así, una sola búsqueda en el panel de administración muestra únicamente las cuentas de la sesión.

---

## 1. Entorno aislado del rol D

```bash
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d     # levantar
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v   # eliminar sin dejar datos
```

- No necesita archivo `.env`. Usa valores de demostración: usuario `vint_cap_user`, base `vint_capacitacion`, puerto `5434` publicado solo en `127.0.0.1`.
- Carga el esquema `migraciones/1_up.sql` y luego `capacitacion/seed_anonimizado.sql`, que trae 3 cuentas ficticias `@vint-demo.local` y 2 prendas.
- **Verificado el 06/12/2026:** se levantó desde cero, quedó en estado `healthy` y tenía 3 usuarios, todos `@vint-demo.local` (0 cuentas no ficticias), y 2 prendas.

---

## C. Guía paso a paso

### C.1 Preparación (30 minutos antes)

1. **Docker.** Abre Docker Desktop y espera a que diga "Engine running". En Git Bash, desde `c:\vint`:
   ```bash
   docker compose -f infra/docker-compose.yml up -d db backup
   docker compose -f infra/docker-compose.yml --profile app up -d api
   docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d
   docker ps
   ```
   📸 **Foto 1:** `docker ps` con `vint_db`, `vint_backup`, `vint_api` y `vint_db_capacitacion`.
2. **Formularios.** Ten listos los enlaces de los dos Google Forms (ver D.1 y D.2) y revisa que el pre-test **no muestre las respuestas correctas**.
3. **Asistencia y observación.** Imprime la lista de asistencia (D.3) y la hoja de observación (D.5), o tenlas en una hoja de papel.
4. **Listas de chequeo.** Envía a cada participante por WhatsApp la lista de su rol (D.4).
5. **Panel de administración.** En tu portátil, inicia sesión como administrador en `vint-project.vercel.app/dashboard/admin` y **escribe `vintcap` en el buscador antes de proyectar**.
   - Al abrirse, la pestaña Usuarios carga el listado completo, y ese listado **no se proyecta nunca**.
   - Si recargas la página, apaga o desconecta el proyector, vuelve a escribir `vintcap` y solo entonces proyecta de nuevo.

### C.2 Desarrollo de la sesión (75 min)

| Min. | Momento | Qué haces y qué dices |
|---|---|---|
| 0–5 | **Bienvenida** | Lees el texto de bienvenida (abajo). Firman la asistencia con la hora de llegada y marcan si autorizan fotos |
| 5–10 | **Pre-test** | Envías el enlace del Formulario 1. Lo responden **sin ayuda**: "No importa si no saben, es para medir lo que aprendemos" |
| 10–25 | **Demostración guiada** | Muestras en tu pantalla: (1) explorar, filtrar y ver una prenda; (2) publicar una prenda; (3) comprar y cancelar; (4) el panel del vendedor y su reporte; (5) en Git Bash, `docker ps`, el respaldo y el simulacro. 📸 **Foto 2:** la pantalla mientras explicas |
| 25–55 | **Práctica por rol** | A y B se registran con su correo `+vintcap` y siguen su lista (D.4). D sigue la suya en tu portátil. Tú pasas por cada puesto **sin hacerlo por ellos** y llenas la hoja de observación (D.5). Al técnico no le dictes comandos: él lee la lista y ejecuta el simulacro con `time`. 📸 **Fotos 3 a 5:** la pantalla de cada participante |
| 45–55 | **Demostración del rol C** (mientras siguen practicando) | Proyectas el panel **ya filtrado con `vintcap`** y sigues el guion del rol C (D.4). 📸 **Foto 6:** el panel filtrado, solo con las cuentas de prueba |
| 55–65 | **Post-test y encuesta** | Envías el enlace del Formulario 2 |
| 65–75 | **Cierre y limpieza** | B **pausa o elimina** su prenda de prueba. Tú **desactivas** las cuentas `+vintcap` en el panel, que sigue filtrado. El técnico apaga el entorno con `down -v`. Preguntas, agradecimiento y hora de salida en la asistencia. 📸 **Foto 7:** la asistencia firmada |

**Texto de bienvenida (léelo tal cual):**
> "Hoy vamos a aprender a usar VINT según su rol, en una sola sesión de 75 minutos. Para proteger los datos personales de los usuarios reales, como exige la Ley 1581, trabajamos así:
> - Quienes hacen de comprador y de vendedor van a usar la página real de VINT, pero solo con cuentas de prueba que vamos a crear hoy, con su correo terminado en `+vintcap`. Esas cuentas se desactivan al final de la sesión.
> - El panel de administrador lo muestro yo con mi sesión. Solo voy a buscar las cuentas de prueba de hoy; no voy a mostrar la lista de usuarios reales.
> - Quien hace de técnico trabaja en un entorno aislado, en este portátil, con datos ficticios.
>
> Voy a tomar fotos de las pantallas, no de sus caras, salvo que me lo autoricen en la lista de asistencia."

### C.3 Después de la sesión (30 min)

1. Comprueba que en el panel de administración, con el filtro `vintcap`, todas las cuentas de prueba están **inactivas**. 📸 Toma una captura del panel filtrado.
2. Comprueba que `docker ps` ya no muestra `vint_db_capacitacion`.
3. Abre la hoja de respuestas de los formularios y calcula los indicadores (E.2).
4. Llena el TR-04 (sección E).
5. Guarda en `evidencias/capacitacion/`:
   - las fotos;
   - la asistencia y la hoja de observación, fotografiadas o escaneadas;
   - las capturas de los resultados de Forms;
   - la salida del simulacro del técnico.

---

## D. Material para la sesión

### D.1 Encuesta de satisfacción (nivel 1) — Formulario 2

Escala lineal de 1 (muy en desacuerdo) a 5 (muy de acuerdo). Cada ítem corresponde a una dimensión de la Figura 1 del TR-04:

| # | Ítem | Dimensión (Figura 1) |
|---|---|---|
| 1 | La explicación del facilitador fue clara y fácil de seguir. | Claridad del facilitador |
| 2 | El contenido es pertinente para usar VINT en mi rol. | Pertinencia del contenido |
| 3 | El material de apoyo (lista de chequeo y guía) fue útil. | Material de apoyo |
| 4 | El tiempo de la sesión fue adecuado. | Duración |
| 5 | Me siento capaz de hacer mis tareas en VINT sin ayuda. | Aplicabilidad |
| 6 | (Abierta) ¿Qué mejorarías de la capacitación? | — |

### D.2 Cuestionario pre-test y post-test (nivel 2) — Formularios 1 y 2

Selección única, 1 punto cada una. La correcta está marcada con ✔. Se aprueba con **4 de 5** o más.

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

Los dos formularios se crean con [crear_formularios_google.gs](crear_formularios_google.gs). En el campo de rol, los participantes solo pueden elegir Comprador, Vendedor o Técnico / DBA, porque el rol de Administrador lo demuestra el facilitador.

### D.3 Lista de asistencia

**Capacitación VINT — Uso del sistema y procedimientos de respaldo (TR-03)**
Fecha: ___/12/2026 · Lugar: __________ · Modalidad: presencial · Facilitador: __________

| Nº | Nombre completo | Rol asignado | Hora de llegada | Hora de salida | Firma | Autoriza fotos (Sí/No) |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |

### D.4 Listas de chequeo por rol

**Rol A — Comprador** (participante, en `https://vint-project.vercel.app`)
- [ ] A1. Registrarse como **comprador**, con nombre `Prueba Cap …` y correo `tucorreo+vintcap@gmail.com`.
- [ ] A2. Explorar el catálogo y filtrar por categoría, talla, género y rango de precio.
- [ ] A3. Abrir el detalle de una prenda.
- [ ] A4. Agregar una prenda a favoritos y quitarla (`/favoritos`).
- [ ] A5. Enviar un mensaje al vendedor de **tu** prenda de prueba: el comprador 1 usa la PRUEBA 1 y el comprador 2 la PRUEBA 2.
- [ ] A6. Comprar **tu** prenda de prueba con el checkout simulado y ver el pedido en "Mis compras".
- [ ] A7. Cancelar el pedido y comprobar que la prenda vuelve a estar disponible.

Cada comprador solo interactúa con su prenda de prueba del rol B: no se escribe ni se compra a vendedores reales.

**Rol B — Vendedor** (participante, en `https://vint-project.vercel.app`)
- [ ] B1. Registrarse como **vendedor**, con nombre `Prueba Cap …` y correo `tucorreo+vintcap@gmail.com`.
- [ ] B2. Publicar **dos** prendas, una para cada comprador, con títulos "PRUEBA 1 …" y "PRUEBA 2 …": categoría, marca (probar la opción "Otra"), talla, condición y precio.
- [ ] B3. Subir la imagen principal de cada una (fotos de prendas, sin personas) y comprobar que se ven en el catálogo.
- [ ] B4. Editar el precio de una de ellas y pausarla y reactivarla. Hacerlo **antes** de que los compradores las compren.
- [ ] B5. Responder los mensajes de los dos compradores.
- [ ] B6. Revisar el panel del vendedor y descargar el reporte de ventas en PDF y en Excel.
- [ ] B7. Al cierre, **pausar o eliminar** las dos prendas de prueba.

**Rol C — Administrador, incluye operador / soporte** (lo demuestra el facilitador con su sesión de administrador)
- [ ] C1. Antes de proyectar, abrir `/dashboard/admin` y escribir `vintcap` en el buscador.
- [ ] C2. Mostrar que el filtro solo deja las cuentas de prueba de la sesión. Si hace falta precisar, buscar por el correo exacto de cada una.
- [ ] C3. Mostrar el filtro por rol y por estado **sobre esa misma búsqueda**.
- [ ] C4. Explicar la diferencia entre desactivar y eliminar: una cuenta con historial se desactiva y conserva sus ventas.
- [ ] C5. Mostrar las pestañas **Roles** y **Permisos** (no tienen datos personales).
- [ ] C6. Tarea de soporte: ante "no puedo entrar", buscar la cuenta de prueba por su correo y revisar si está activa.
- [ ] C7. Al cierre, **desactivar** todas las cuentas `+vintcap` y mostrar que quedaron inactivas.

Durante toda la demostración: no se proyecta la lista completa, ni la búsqueda vacía, ni datos de usuarios reales. Si se recarga la página, se deja de proyectar hasta volver a filtrar.

**Rol D — Técnico / DBA** (participante, Git Bash en el portátil, desde `c:\vint`)
- [ ] D1. Ver el estado de los servicios con `docker ps`: deben estar `vint_db`, `vint_backup`, `vint_api` y `vint_db_capacitacion`.
- [ ] D2. Comprobar que la base aislada solo tiene cuentas `@vint-demo.local`:
  ```bash
  docker exec -e PGPASSWORD=vint_cap_demo_2026 vint_db_capacitacion psql -U vint_cap_user -d vint_capacitacion -c "SELECT correo, activo FROM seguridad.usuarios;"
  ```
- [ ] D3. Hacer un respaldo manual: `docker exec vint_backup sh -c "sh /respaldo.sh"`.
- [ ] D4. Verificar la huella del respaldo. Debe decir **OK**:
  ```bash
  cd respaldos/logicos && sha256sum -c "$(ls -t *.sha256 | head -1)" && cd -
  ```
- [ ] D5. Ejecutar el simulacro midiendo el tiempo: `time ./infra/scripts/simulacro_restauracion.sh`. Anotar el tiempo `real` y el número de tablas restauradas.
- [ ] D6. Comprobar que la API responde: abrir `http://localhost:8000/health`.
- [ ] D7. Apagar el entorno de capacitación:
  ```bash
  docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v
  ```

### D.5 Hoja de observación del facilitador

| Participante | Rol | Ítems completados (ej. A1–A7) | ¿Sin ayuda? (ítems donde ayudaste) | Incidentes (falla que impidió terminar una tarea) | Tiempo `real` del simulacro (solo D) |
|---|---|---|---|---|---|
| | Comprador 1 | __ / 7 | | | — |
| | Comprador 2 | __ / 7 | | | — |
| | Vendedor | __ / 7 | | | — |
| | Técnico / DBA | __ / 7 | | | |

Totales por rol: A = 7 ítems · B = 7 ítems · D = 7 ítems. El rol C no se evalúa: es una demostración.

---

## E. TR-04 — Qué llenar después de la sesión

### E.1 Datos generales y Tabla 1

- **Fecha:** 06/12/2026 · **Horario:** `[inicio]` – `[fin]` · **Modalidad:** presencial · **Facilitador:** `[nombre]`
- **Entornos:**
  - Roles A y B: web de producción, solo con cuentas de prueba `+vintcap` creadas y desactivadas en la sesión.
  - Rol C: demostración del facilitador sobre esas mismas cuentas.
  - Rol D: entorno aislado `vint-capacitacion` con datos ficticios `@vint-demo.local`.
  - No se usaron ni se mostraron datos personales reales.

**Tabla 1 — Asistencia por rol** (una sola sesión):

| Rol | Fecha | Convocados | Asistentes | % asistencia |
|---|---|---|---|---|
| Comprador | 06/12/2026 | 2 | `[n]` | `[asistentes ÷ 2 × 100]` |
| Vendedor | 06/12/2026 | 1 | `[n]` | `[%]` |
| Administrador (incluye operador / soporte) | 06/12/2026 | — | — | Demostrado por el facilitador |
| Técnico / DBA | 06/12/2026 | 1 | `[n]` | `[%]` |
| **Total participantes** | 06/12/2026 | 4 | `[n]` | `[%]` |

### E.2 Metas e indicadores

| Nivel | Meta | Cómo se calcula | Dónde sale |
|---|---|---|---|
| **1 Reacción** | Promedio ≥ 4,0 | Promedio de los ítems 1–5 de D.1, de todos los participantes. Para la Figura 1, el promedio de cada ítem por separado | Formulario 2 |
| **2 Aprendizaje** | ≥ 80 % aprueban el post-test (≥ 4/5), con mejora frente al pre-test, y cumplimiento de la lista de chequeo | Aprobación = participantes con post-test ≥ 4 ÷ total × 100. Mejora = promedio del post-test − promedio del pre-test (en puntos y en %). Cumplimiento = ítems completados ÷ ítems totales × 100, por persona y en promedio | Formularios 1 y 2 + hoja de observación (D.5) |
| **3 Comportamiento** | Tareas clave hechas sin ayuda en la sesión. Seguimiento a 7 días el 13/12/2026, junto con el PITR | Sí/No por tarea clave: A6–A7 (comprar y cancelar), B2–B3 (publicar con imagen), D5 (simulacro) | Hoja de observación |
| **4 Resultados** | Simulacro del técnico dentro del RTO (≤ 2 h) y 0 incidentes críticos en la sesión. La reducción de tickets se mide después del corte (fase 2) | Tiempo `real` del `time` del simulacro comparado con 2 h; número de incidentes anotados | Salida de `time` + observación |

### E.3 Textos para el TR-04 (completa los corchetes)

> **Nivel 1 — Reacción.** El promedio de satisfacción fue `[x,x]` / 5,0. Por dimensión: claridad del facilitador `[x,x]`, pertinencia del contenido `[x,x]`, material de apoyo `[x,x]`, duración `[x,x]` y aplicabilidad `[x,x]` (Figura 1). Meta ≥ 4,0: `[cumplida / no cumplida]`.

> **Nivel 2 — Aprendizaje.** El puntaje promedio pasó de `[x,x]` / 5 (`[x] %`) en el pre-test a `[x,x]` / 5 (`[x] %`) en el post-test, una mejora de `[x]` puntos. Aprobaron el post-test (≥ 4/5) `[n]` de 4 participantes (`[x] %`). El cumplimiento promedio de la lista de chequeo fue de `[x] %`. Meta (≥ 80 % de aprobación con mejora frente al pre-test): `[cumplida / no cumplida]`.

> **Nivel 3 — Comportamiento.** Tareas clave hechas sin ayuda durante la sesión:
> - El comprador completó y canceló un pedido: `[Sí/No]`.
> - El vendedor publicó una prenda con imagen y condición normalizada: `[Sí/No]`.
> - El técnico ejecutó el simulacro de restauración siguiendo la guía, sin asistencia: `[Sí/No]`.
>
> El seguimiento a 7 días queda **programado para el 13/12/2026**, junto con el simulacro PITR del TR-01, y se adjuntará como anexo.

> **Nivel 4 — Resultados.** El simulacro ejecutado por el participante técnico tardó `[x]` (tiempo `real`), frente a un RTO objetivo de 2 horas: `[dentro / fuera]` del objetivo. Incidentes críticos en la sesión: `[n]`. La reducción de tickets de soporte se medirá después del corte a PostgreSQL (fase 2), cuando la web y la app dejen de usar Supabase.

### E.4 Anexos del TR-04

| Anexo | Contenido |
|---|---|
| A | Lista de asistencia firmada (D.3) |
| B | **Fotos de la sesión**: pantallas, no caras, salvo autorización (fotos 1 a 7) |
| C | "Sesión presencial, no se grabó; se reemplaza con asistencia firmada, fotos y encuesta con fecha y hora" |
| D | Resultados del Formulario 1 (pre-test): captura del resumen de Forms |
| E | Resultados del Formulario 2 (post-test y encuesta): captura del resumen y de la hoja de respuestas con fecha y hora |
| F | **Salida del simulacro del técnico**, con el tiempo `real` y "SHA-256: OK" |
| — | Hoja de observación (D.5) y captura de las cuentas `+vintcap` desactivadas |

Si las letras de los anexos A, D y E no coinciden con las de tu documento, conserva las tuyas: solo B, C y F están fijados.

---

## Checklist de preparación del día

**La víspera o en la mañana**
- [ ] Participantes confirmados: 2 compradores, 1 vendedor y 1 técnico. Con 4 personas, la meta de aprobación (≥ 80 %) exige que **los 4** aprueben, porque 3 de 4 es 75 %.
- [ ] Pedir a A y B que traigan su celular o computador con acceso a su Gmail, para confirmar el registro.
- [ ] Formularios (ver D.1 y D.2):
  - [ ] **Formulario 2:** los 5 ítems de escala dicen exactamente lo de D.1, en ese orden, y está la pregunta abierta.
  - [ ] **Ambos formularios:** el campo de rol ofrece solo Comprador, Vendedor y Técnico / DBA.
  - [ ] **Formulario 1:** Configuración → Cuestionarios, con "Respuestas correctas" y "Preguntas respondidas incorrectamente" desmarcadas.
  - [ ] **Ambos formularios:** "Aceptar respuestas" activado. Tú no los respondes.
- [ ] Imprimir la asistencia (D.3) y la hoja de observación (D.5).
- [ ] Enviar a cada participante la lista de chequeo de su rol (D.4).

**30 minutos antes**
- [ ] Docker en "Engine running" y los comandos de C.1. 📸 Foto 1.
- [ ] Ejecutar D2 tú mismo y comprobar que solo hay cuentas `@vint-demo.local`.
- [ ] Panel de administración abierto y **filtrado con `vintcap`** antes de conectar el proyector.
- [ ] Enlaces de los dos formularios a mano: en el bloc de notas o como QR (Enviar → 🔗 → Acortar URL).
- [ ] Cargador del portátil y Wi-Fi probados en el lugar.

**Al terminar**
- [ ] Cuentas `+vintcap` desactivadas y la prenda de prueba pausada o eliminada.
- [ ] `vint_db_capacitacion` apagado con `down -v`.
- [ ] Fotos y capturas guardadas en `evidencias/capacitacion/`.
