# Plantilla de Evidencias y Métricas Kirkpatrick (`TR-04`)

## 1. Datos generales de la sesión
- **Proyecto:** VINT (Ficha 3278641 — SENA CEET)
- **Fecha de ejecución:** `[dd/mm/aaaa]`
- **Horario:** `[hh:mm]` – `[hh:mm]`
- **Facilitador / Responsable:** `[Nombre completo]`
- **Entorno utilizado:** `vint-capacitacion` (PostgreSQL 17 aislado, base anonimizada)

---

## 2. Registro de asistencia y cumplimiento práctico
| Participante | Rol asignado | Completó checklist práctico (Sí/No) | Observaciones |
|---|---|---|---|
| `[Nombre 1]` | Comprador | `[Sí / No]` | `[Notas]` |
| `[Nombre 2]` | Vendedor | `[Sí / No]` | `[Notas]` |
| `[Nombre 3]` | Administrador | `[Sí / No]` | `[Notas]` |
| `[Nombre 4]` | Técnico / DBA | `[Sí / No]` | `[Notas]` |

---

## 3. Evaluación Modelo Kirkpatrick (4 Niveles)

### Nivel 1 — Reacción (Satisfacción del participante)
- **Métrica:** Encuesta de satisfacción (escala 1 a 5) sobre claridad del material, entorno práctico y ritmo de la sesión.
- **Promedio obtenido:** `[x.x / 5.0]`
- **Porcentaje de participantes satisfechos (>= 4.0):** `[%]`

### Nivel 2 — Aprendizaje (Conocimientos y habilidades adquiridas)
- **Métrica:** Evaluación práctica por rol y cuestionario corto post-sesión.
- **Puntaje promedio pre-test vs. post-test:** `[Pre %]` -> `[Post %]`
- **Tasa de aprobación (>= 80%):** `[%]`

### Nivel 3 — Comportamiento (Transferencia al flujo operativo)
- **Métrica:** Verificación en entorno de staging/pruebas a los 7 días de la capacitación.
- **Tareas validadas sin asistencia:**
  - Publicación correcta de prendas con estado normalizado: `[Sí / No]`
  - Uso correcto de cancelaciones/reportes: `[Sí / No]`
  - Ejecución autónoma de `simulacro_restauracion.sh` por DBA: `[Sí / No]`

### Nivel 4 — Resultados (Impacto operativo en el proyecto)
- **Métrica:** Reducción de errores operativos, tiempo medio de recuperación (RTO) en simulacro y disponibilidad tras la migración.
- **RTO medido en simulacro de restauración:** `[minutos]`
- **Incidentes críticos post-capacitación:** `[0]`

---

## 4. Evidencias adjuntas
- [ ] Captura de `docker compose -p vint-capacitacion ps`
- [ ] Log de ejecución de `simulacro_restauracion.sh` y verificación SHA-256
- [ ] Salida de `4_validacion_auditoria.sql` con 0 anomalías
- [ ] Listado de asistencia y resultados de encuesta Kirkpatrick
