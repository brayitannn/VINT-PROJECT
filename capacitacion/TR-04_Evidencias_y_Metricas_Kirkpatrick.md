# Plantilla de Evidencias y Métricas Kirkpatrick (`TR-04`)

Cómo calcular cada valor y textos listos para completar: [TR-03_Guia_y_Listas_Chequeo.md](TR-03_Guia_y_Listas_Chequeo.md), sección E.

## 1. Datos generales de la sesión
- **Proyecto:** VINT (Ficha 3278641 — SENA CEET)
- **Formato:** una sola sesión presencial de 75 minutos, con 4 roles
- **Fecha de ejecución:** 06/12/2026 · **Horario:** `[hh:mm]` – `[hh:mm]`
- **Facilitador / responsable:** `[Nombre completo]`
- **Entornos:**
  - Comprador y vendedor: web de producción, solo con cuentas de prueba `+vintcap` creadas y desactivadas en la sesión.
  - Administrador (incluye operador / soporte): demostración del facilitador sobre esas mismas cuentas.
  - Técnico / DBA: entorno aislado `vint-capacitacion` con datos ficticios `@vint-demo.local`.

## 2. Tabla 1 — Asistencia por rol
| Rol | Fecha | Convocados | Asistentes | % asistencia |
|---|---|---|---|---|
| Comprador | 06/12/2026 | 2 | `[n]` | `[%]` |
| Vendedor | 06/12/2026 | 1 | `[n]` | `[%]` |
| Administrador (incluye operador / soporte) | 06/12/2026 | — | — | Demostrado por el facilitador |
| Técnico / DBA | 06/12/2026 | 1 | `[n]` | `[%]` |

## 3. Evaluación Kirkpatrick
| Nivel | Meta | Resultado |
|---|---|---|
| 1 Reacción | Promedio ≥ 4,0 (Formulario 2) | `[x,x / 5,0]`; Figura 1 por dimensión: claridad, pertinencia, material, duración, aplicabilidad |
| 2 Aprendizaje | ≥ 80 % aprueban el post-test (≥ 4/5), con mejora frente al pre-test, y cumplimiento de la lista de chequeo | Pre `[x %]` → Post `[x %]`; aprobación `[x %]`; cumplimiento `[x %]` |
| 3 Comportamiento | Tareas clave hechas sin ayuda en la sesión; seguimiento a 7 días el 13/12/2026, junto con el PITR | Comprar y cancelar `[Sí/No]` · Publicar `[Sí/No]` · Simulacro `[Sí/No]` |
| 4 Resultados | Simulacro dentro del RTO (≤ 2 h) y 0 incidentes críticos. La reducción de tickets se mide después del corte (fase 2) | RTO `[tiempo real]` · Incidentes `[n]` |

## 4. Anexos
- **A:** Lista de asistencia firmada.
- **B:** Fotos de la sesión: pantallas, no caras, salvo autorización.
- **C:** Sesión presencial, no se grabó; se reemplaza con asistencia firmada, fotos y encuesta con fecha y hora.
- **D–E:** Resultados de los Formularios 1 y 2.
- **F:** Salida del simulacro del técnico, con el tiempo `real` y "SHA-256: OK".
