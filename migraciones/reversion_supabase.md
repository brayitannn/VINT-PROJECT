# Guía de Reversión de Corte hacia Supabase (`TR-02 §9`)

## Criterios de activación del rollback
Ejecutar la reversión inmediata hacia **Supabase** si durante la ventana de mantenimiento ocurre cualquiera de los siguientes eventos:
1. La auditoría de `migraciones/4_validacion_auditoria.sql` reporta diferencias en `COUNT(*)`, sumas de control (`SUM(precio)` / `SUM(total)`) o llaves foráneas huérfanas (`> 0`).
2. Fallan las pruebas de humo de autenticación (login con hashes `bcrypt` migrados), publicación de prendas o carga de imágenes `/media/`.
3. Se supera el tiempo máximo de la ventana de corte sin completar el cutover.

## Procedimiento paso a paso (sin pérdida de datos)
1. **Mantener modo mantenimiento activo** en web (Vercel) y API (`api-vint`) para evitar escrituras divididas (*split-brain*).
2. **Restaurar variables de entorno en backend (`api-vint/.env`):**
   - Asegurar `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` apuntando al proyecto Supabase original (que permaneció intacto durante la migración).
   - Reiniciar el servicio `uvicorn` / contenedor de FastAPI.
3. **Verificar frontend (Next.js en Vercel) y app móvil (`vint_app_movil`):**
   - Confirmar que `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `NEXT_PUBLIC_API_URL` apuntan al entorno Supabase activo.
4. **Validar operación normal en Supabase:**
   - `GET /` (healthcheck), `GET /api/products/categories`, `GET /api/products/estados`, inicio de sesión y carga de catálogo (`v_catalogo_publico`).
5. **Reabrir tráfico al público** y analizar los logs del fallo en PostgreSQL 17 antes de reprogramar la ventana.
6. *(Opcional, solo para limpiar el destino tras diagnóstico)* Ejecutar:
   ```bash
   ./migraciones/migrar.sh --rollback
   ```
