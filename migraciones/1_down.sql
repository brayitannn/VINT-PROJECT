-- =============================================================================
-- 1_down.sql — Reversión ordenada y segura de la estructura en PostgreSQL 17 (TR-02)
-- Elimina vistas, funciones, tablas en public y los esquemas del proyecto VINT.
-- =============================================================================

BEGIN;

-- 1. Vistas y funciones en esquema public
DROP VIEW IF EXISTS public.v_catalogo_publico CASCADE;
DROP VIEW IF EXISTS public.v_usuarios_publico CASCADE;

DROP FUNCTION IF EXISTS public.get_catalogo_publico() CASCADE;
DROP FUNCTION IF EXISTS public.get_id_usuario_por_correo(VARCHAR) CASCADE;
DROP FUNCTION IF EXISTS public.actualizar_mi_perfil_vint(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) CASCADE;

-- 2. Tablas en esquema public (orden inverso de dependencias)
DROP TABLE IF EXISTS public.eventos_usuario CASCADE;
DROP TABLE IF EXISTS public.vendedor_comentarios CASCADE;
DROP TABLE IF EXISTS public.seguidores CASCADE;
DROP TABLE IF EXISTS public.mensajes CASCADE;
DROP TABLE IF EXISTS public.notificaciones CASCADE;
DROP TABLE IF EXISTS public.favoritos CASCADE;
DROP TABLE IF EXISTS public.pedidos CASCADE;

-- 3. Esquemas del proyecto VINT (orden inverso de dependencias)
DROP SCHEMA IF EXISTS facturacion CASCADE;
DROP SCHEMA IF EXISTS ventas CASCADE;
DROP SCHEMA IF EXISTS catalogo CASCADE;
DROP SCHEMA IF EXISTS seguridad CASCADE;

COMMIT;
