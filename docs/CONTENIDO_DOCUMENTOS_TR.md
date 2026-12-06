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

## C, D y E. Capacitación y TR-04

Se movieron a [capacitacion/TR-03_Guia_y_Listas_Chequeo.md](../capacitacion/TR-03_Guia_y_Listas_Chequeo.md), en la versión ajustada del 06/12/2026, para que no haya dos copias distintas. Ese archivo tiene:
- **C:** la guía paso a paso.
- **D:** el material de la sesión (encuesta, cuestionario, asistencia, listas de chequeo y hoja de observación).
- **E:** las metas, los cálculos, los textos y los anexos del TR-04.
- El checklist de preparación del día.

---

## F. TR-03 — Texto para el documento (si te falta)

**1. Objetivo.** Capacitar a los usuarios de VINT, según su rol, en el uso del sistema y en los procedimientos técnicos de respaldo y restauración definidos en TR-01, usando un entorno seguro que no exponga datos personales reales.

**2. Población objetivo y roles.** Una sola sesión con 4 roles:
- Comprador.
- Vendedor.
- Administrador de plataforma, que incluye operador / soporte. Lo demuestra el facilitador.
- Administrador técnico (DBA).

**3. Metodología.**
- Sesión presencial de 75 minutos: bienvenida, pre-test, demostración guiada, práctica por rol con lista de chequeo, post-test con encuesta, y cierre con limpieza.
- Aprender haciendo: cada participante ejecuta las tareas de su rol, y el facilitador observa sin hacerlo por él.

**4. Entornos y protección de datos (Ley 1581 de 2012).**
- **Comprador y vendedor:** practican en la web de producción, solo con cuentas de prueba creadas para la sesión y desactivadas al final. El *preview* de Vercel apunta a los mismos datos reales, así que no sirve como staging.
- **Administrador:** lo demuestra el facilitador con su sesión, buscando solo las cuentas de prueba; nunca se muestra el listado completo de usuarios.
- **Técnico:** usa el entorno aislado `vint-capacitacion` (PostgreSQL 17 en Docker, puerto 5434 solo local), cargado con `capacitacion/seed_anonimizado.sql`, que tiene solo cuentas ficticias `@vint-demo.local`.

**5. Listas de chequeo.** Ver `capacitacion/TR-03_Guia_y_Listas_Chequeo.md`, sección D.4.

**6. Evaluación.**
- Se aplica el modelo Kirkpatrick: nivel 1 (encuesta), nivel 2 (pre-test y post-test, más cumplimiento de la lista de chequeo), nivel 3 (tareas clave sin ayuda en la sesión y seguimiento a 7 días, el 13/12/2026) y nivel 4 (simulacro dentro del RTO de 2 h y 0 incidentes críticos).
- Los resultados se registran en TR-04.

**7. Despliegue y limpieza del entorno.**
```bash
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d     # levantar
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v   # eliminar sin dejar datos
```
