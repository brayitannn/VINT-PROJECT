-- =============================================================================
-- 4_validacion_auditoria.sql — Auditoría post-migración Supabase -> PostgreSQL 17 (TR-02 §6)
--
-- Incluye:
--   1. Conteos exactos (COUNT(*)) por esquema y tabla
--   2. Sumas de control (totales monetarios de prendas y pedidos)
--   3. Muestreo aleatorio de registros migrados
--   4. Detección de llaves foráneas huérfanas e inconsistencias
--   5. Verificación de reescritura de URLs hacia /media/ y normalización de usuarios
-- =============================================================================

\echo '=== 1. CONTEO DE REGISTROS POR TABLA ==='
SELECT 'seguridad.roles'             AS tabla, COUNT(*) AS total FROM seguridad.roles
UNION ALL SELECT 'seguridad.permisos',          COUNT(*) FROM seguridad.permisos
UNION ALL SELECT 'seguridad.rol_permisos',      COUNT(*) FROM seguridad.rol_permisos
UNION ALL SELECT 'seguridad.usuarios',          COUNT(*) FROM seguridad.usuarios
UNION ALL SELECT 'seguridad.sanciones',         COUNT(*) FROM seguridad.sanciones
UNION ALL SELECT 'catalogo.categorias',         COUNT(*) FROM catalogo.categorias
UNION ALL SELECT 'catalogo.marcas',             COUNT(*) FROM catalogo.marcas
UNION ALL SELECT 'catalogo.estados_prenda',     COUNT(*) FROM catalogo.estados_prenda
UNION ALL SELECT 'catalogo.prendas',            COUNT(*) FROM catalogo.prendas
UNION ALL SELECT 'catalogo.imagenes_prendas',   COUNT(*) FROM catalogo.imagenes_prendas
UNION ALL SELECT 'ventas.carritos',             COUNT(*) FROM ventas.carritos
UNION ALL SELECT 'ventas.carrito_detalle',      COUNT(*) FROM ventas.carrito_detalle
UNION ALL SELECT 'facturacion.facturas',        COUNT(*) FROM facturacion.facturas
UNION ALL SELECT 'facturacion.factura_detalle', COUNT(*) FROM facturacion.factura_detalle
UNION ALL SELECT 'public.pedidos',              COUNT(*) FROM public.pedidos
UNION ALL SELECT 'public.favoritos',            COUNT(*) FROM public.favoritos
UNION ALL SELECT 'public.notificaciones',       COUNT(*) FROM public.notificaciones
UNION ALL SELECT 'public.mensajes',             COUNT(*) FROM public.mensajes
UNION ALL SELECT 'public.seguidores',           COUNT(*) FROM public.seguidores
UNION ALL SELECT 'public.vendedor_comentarios', COUNT(*) FROM public.vendedor_comentarios
UNION ALL SELECT 'public.eventos_usuario',      COUNT(*) FROM public.eventos_usuario
ORDER BY tabla;

\echo '=== 2. SUMAS DE CONTROL (PRENDAS Y PEDIDOS) ==='
SELECT
    estado_publicacion,
    COUNT(*)                         AS cantidad_prendas,
    COALESCE(SUM(precio), 0)::NUMERIC(14,2) AS suma_precios
FROM catalogo.prendas
GROUP BY estado_publicacion
ORDER BY estado_publicacion;

SELECT
    estado,
    COUNT(*)                         AS cantidad_pedidos,
    COALESCE(SUM(precio), 0)::NUMERIC(14,2) AS suma_precio_prendas,
    COALESCE(SUM(total), 0)::NUMERIC(14,2)  AS suma_total_con_envio
FROM public.pedidos
GROUP BY estado
ORDER BY estado;

\echo '=== 3. MUESTREO ALEATORIO (VERIFICACION VISUAL) ==='
SELECT id_usuario, id_auth_supabase, correo, primer_nombre, primer_apellido, id_rol,
       (password_hash IS NOT NULL AND password_hash <> '') AS tiene_hash_bcrypt
FROM seguridad.usuarios
ORDER BY RANDOM()
LIMIT 20;

SELECT id_prenda, titulo, precio, estado_publicacion, id_usuario, id_categoria, id_marca, id_estado_prenda
FROM catalogo.prendas
ORDER BY RANDOM()
LIMIT 20;

\echo '=== 4. DETECCION DE LLAVES FORANEAS HUERFANAS E INCONSISTENCIAS ==='
SELECT 'prendas_sin_usuario' AS chequeo, COUNT(*) AS anomalias
FROM catalogo.prendas p
LEFT JOIN seguridad.usuarios u ON u.id_usuario = p.id_usuario
WHERE u.id_usuario IS NULL
UNION ALL
SELECT 'prendas_sin_categoria', COUNT(*)
FROM catalogo.prendas p
LEFT JOIN catalogo.categorias c ON c.id_categoria = p.id_categoria
WHERE p.id_categoria IS NOT NULL AND c.id_categoria IS NULL
UNION ALL
SELECT 'prendas_sin_marca', COUNT(*)
FROM catalogo.prendas p
LEFT JOIN catalogo.marcas m ON m.id_marca = p.id_marca
WHERE p.id_marca IS NOT NULL AND m.id_marca IS NULL
UNION ALL
SELECT 'prendas_sin_estado', COUNT(*)
FROM catalogo.prendas p
LEFT JOIN catalogo.estados_prenda ep ON ep.id_estado_prenda = p.id_estado_prenda
WHERE p.id_estado_prenda IS NOT NULL AND ep.id_estado_prenda IS NULL
UNION ALL
SELECT 'imagenes_sin_prenda', COUNT(*)
FROM catalogo.imagenes_prendas i
LEFT JOIN catalogo.prendas p ON p.id_prenda = i.id_prenda
WHERE p.id_prenda IS NULL
UNION ALL
-- Informativo, NO es anomalía: el pedido conserva su copia de la prenda aunque
-- el vendedor la haya borrado (pedidos.id_prenda no tiene FK, igual que en Supabase).
SELECT 'info_pedidos_con_prenda_borrada', COUNT(*)
FROM public.pedidos ped
LEFT JOIN catalogo.prendas p ON p.id_prenda = ped.id_prenda
WHERE p.id_prenda IS NULL
UNION ALL
SELECT 'pedidos_sin_comprador', COUNT(*)
FROM public.pedidos ped
LEFT JOIN seguridad.usuarios u ON u.id_auth_supabase = ped.user_id
WHERE u.id_usuario IS NULL
UNION ALL
SELECT 'pedidos_sin_vendedor', COUNT(*)
FROM public.pedidos ped
LEFT JOIN seguridad.usuarios u ON u.id_auth_supabase = ped.vendedor_id
WHERE u.id_usuario IS NULL
UNION ALL
SELECT 'favoritos_sin_prenda', COUNT(*)
FROM public.favoritos f
LEFT JOIN catalogo.prendas p ON p.id_prenda = f.id_prenda
WHERE p.id_prenda IS NULL;

\echo '=== 5. VERIFICACION DE URLS (/media/) Y NORMALIZACION DE USUARIOS ==='
SELECT 'imagenes_aun_en_supabase' AS chequeo, COUNT(*) AS anomalias
FROM catalogo.imagenes_prendas
WHERE url_imagen ~* 'supabase\.co/storage/v1/object/'
UNION ALL
SELECT 'avatares_aun_en_supabase', COUNT(*)
FROM seguridad.usuarios
WHERE avatar_url ~* 'supabase\.co/storage/v1/object/'
UNION ALL
SELECT 'pedidos_img_aun_en_supabase', COUNT(*)
FROM public.pedidos
WHERE imagen_prenda ~* 'supabase\.co/storage/v1/object/'
UNION ALL
SELECT 'usuarios_correo_no_normalizado', COUNT(*)
FROM seguridad.usuarios
WHERE correo <> LOWER(TRIM(correo))
UNION ALL
SELECT 'usuarios_sin_uuid_auth', COUNT(*)
FROM seguridad.usuarios
WHERE id_auth_supabase IS NULL;

\echo '=== 6. VERIFICACION DE VISTAS PUBLICAS ==='
SELECT COUNT(*) AS filas_v_catalogo_publico FROM public.v_catalogo_publico;
SELECT COUNT(*) AS filas_v_usuarios_publico FROM public.v_usuarios_publico;
