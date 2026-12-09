-- =============================================================================
-- 3_reescribir_urls.sql — Reescritura de URLs de Supabase Storage hacia /media/ (TR-02)
--
-- Convierte URLs del formato:
--   https://<proyecto>.supabase.co/storage/v1/object/public/<bucket>/<ruta>
--   https://<proyecto>.supabase.co/storage/v1/object/sign/<bucket>/<ruta>?token=...
-- al prefijo local unificado:
--   /media/<bucket>/<ruta>
--
-- Tablas actualizadas:
--   - catalogo.imagenes_prendas (url_imagen)
--   - seguridad.usuarios (avatar_url)
--   - public.pedidos (imagen_prenda)
--   - public.vendedor_comentarios (autor_avatar)
-- =============================================================================

BEGIN;

-- 1. Imágenes de prendas (catalogo.imagenes_prendas)
UPDATE catalogo.imagenes_prendas
SET url_imagen = regexp_replace(
    split_part(url_imagen, '?', 1),
    '^https?://[^/]+/storage/v1/object/(?:public|sign|authenticated)/',
    '/media/'
)
WHERE url_imagen ~ '^https?://[^/]+/storage/v1/object/(?:public|sign|authenticated)/';

-- 2. Avatares de usuarios (seguridad.usuarios)
UPDATE seguridad.usuarios
SET avatar_url = regexp_replace(
    split_part(avatar_url, '?', 1),
    '^https?://[^/]+/storage/v1/object/(?:public|sign|authenticated)/',
    '/media/'
)
WHERE avatar_url ~ '^https?://[^/]+/storage/v1/object/(?:public|sign|authenticated)/';

-- 3. Snapshot de imagen en pedidos (public.pedidos)
UPDATE public.pedidos
SET imagen_prenda = regexp_replace(
    split_part(imagen_prenda, '?', 1),
    '^https?://[^/]+/storage/v1/object/(?:public|sign|authenticated)/',
    '/media/'
)
WHERE imagen_prenda ~ '^https?://[^/]+/storage/v1/object/(?:public|sign|authenticated)/';

-- 4. Avatar de autor en comentarios de vendedor (public.vendedor_comentarios)
UPDATE public.vendedor_comentarios
SET autor_avatar = regexp_replace(
    split_part(autor_avatar, '?', 1),
    '^https?://[^/]+/storage/v1/object/(?:public|sign|authenticated)/',
    '/media/'
)
WHERE autor_avatar ~ '^https?://[^/]+/storage/v1/object/(?:public|sign|authenticated)/';

COMMIT;
