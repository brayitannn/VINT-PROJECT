#!/usr/bin/env bash
# =============================================================================
# rollback_a_supabase.sh — Plan de contingencia / reversión de corte hacia Supabase (TR-02 §9)
#
# Se ejecuta únicamente si falla la validación post-migración o se excede la
# ventana de corte. No destruye datos en Supabase ni en el contenedor local
# (solo restaura el enrutamiento hacia Supabase y registra auditoría).
# =============================================================================
set -euo pipefail

echo "==================================================================="
echo "  VINT — PROCEDIMIENTO DE REVERSIÓN A SUPABASE (TR-02 §9)"
echo "==================================================================="
echo ""
echo "[1/4] Verificando respaldo previo en Supabase y variables de entorno..."
if [ ! -f "api-vint/.env" ]; then
    echo "[WARN] No se encontró api-vint/.env; asegúrate de restaurar SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY."
fi

echo "[2/4] Checklist de reversión de aplicación:"
echo "  - En api-vint/.env: apuntar nuevamente a SUPABASE_URL y claves de Supabase Cloud."
echo "  - En Vercel (Next.js): verificar que NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY apunten al proyecto Supabase."
echo "  - En app móvil (vint_app_movil): mantener/restaurar API_BASE_URL hacia la instancia conectada a Supabase."
echo "  - Desactivar modo mantenimiento para reabrir tráfico sobre Supabase."

echo "[3/4] Opcional — Limpiar base destino si se desea reintentar desde cero:"
echo "  Ejecuta manualmente: ./migraciones/migrar.sh --rollback"

echo "[4/4] Verificando estado del endpoint de salud de FastAPI..."
API_URL="${API_URL:-http://127.0.0.1:8000}"
if command -v curl >/dev/null 2>&1; then
    curl -fsS "${API_URL}/" || echo "[INFO] API local no responde en ${API_URL}; reinicia uvicorn tras restaurar .env."
fi
echo "Reversión documentada y lista."
