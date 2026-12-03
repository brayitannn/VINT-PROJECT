-- =============================================================================
-- seed_anonimizado.sql — Datos sintéticos y anonimizados para capacitación (TR-03)
-- No contiene información personal real (PII) ni credenciales de producción.
-- =============================================================================

BEGIN;

-- 1. Cargar usuarios anonimizados en staging y ejecutar lógica de normalización
-- Contraseña de prueba para todas las cuentas demo: VintDemo2026*
INSERT INTO seguridad.usuarios_staging (id, email, encrypted_password, raw_user_meta_data, phone)
VALUES
    (
        '11111111-1111-4111-8111-111111111101',
        'Admin.Capacitacion@vint-demo.local',
        crypt('VintDemo2026*', gen_salt('bf', 10)),
        '{"nombre": "Admin Capacitacion VINT", "rol": "admin", "username": "admin_cap", "ciudad": "Bogotá"}'::jsonb,
        '3000000001'
    ),
    (
        '11111111-1111-4111-8111-111111111102',
        'vendedor.demo1@vint-demo.local',
        crypt('VintDemo2026*', gen_salt('bf', 10)),
        '{"nombre": "Camila Demo Vendedora", "rol": "vendedor", "username": "camila_demo", "ciudad": "Medellín"}'::jsonb,
        '3000000002'
    ),
    (
        '11111111-1111-4111-8111-111111111103',
        'comprador.demo1@vint-demo.local',
        crypt('VintDemo2026*', gen_salt('bf', 10)),
        '{"nombre": "Mateo Demo Comprador", "rol": "comprador", "username": "mateo_demo", "ciudad": "Bogotá"}'::jsonb,
        '3000000003'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO seguridad.usuarios (
    id_auth_supabase, id_rol, primer_nombre, primer_apellido, correo,
    telefono, contrasena, password_hash, username, ciudad, activo
)
SELECT
    s.id,
    r.id_rol,
    split_part(s.raw_user_meta_data->>'nombre', ' ', 1),
    COALESCE(NULLIF(split_part(s.raw_user_meta_data->>'nombre', ' ', 2), ''), 'Demo'),
    LOWER(TRIM(s.email)),
    s.phone,
    s.encrypted_password,
    s.encrypted_password,
    s.raw_user_meta_data->>'username',
    s.raw_user_meta_data->>'ciudad',
    TRUE
FROM seguridad.usuarios_staging s
JOIN seguridad.roles r ON r.nombre = CASE LOWER(s.raw_user_meta_data->>'rol')
    WHEN 'admin' THEN 'ADMIN'
    WHEN 'vendedor' THEN 'VENDEDOR'
    ELSE 'COMPRADOR'
END
ON CONFLICT (id_auth_supabase) DO NOTHING;

-- 2. Marcas adicionales de demostración
INSERT INTO catalogo.marcas (nombre)
VALUES ('Zara'), ('Levi''s'), ('Nike'), ('Adidas'), ('Mango')
ON CONFLICT (nombre) DO NOTHING;

-- 3. Prendas de ejemplo anonimizadas con rutas /media/
INSERT INTO catalogo.prendas (
    id_usuario, id_categoria, id_marca, id_estado_prenda,
    titulo, descripcion, talla, color, precio, genero, condicion, estado_publicacion
)
SELECT
    u.id_usuario,
    (SELECT id_categoria FROM catalogo.categorias WHERE nombre = 'Chaquetas' LIMIT 1),
    (SELECT id_marca FROM catalogo.marcas WHERE nombre = 'Levi''s' LIMIT 1),
    (SELECT id_estado_prenda FROM catalogo.estados_prenda WHERE codigo = 'EXCELENTE_ESTADO' LIMIT 1),
    'Chaqueta Denim Vintage Azul',
    'Prenda de demostración para prácticas de capacitación en catálogo y checkout.',
    'M',
    'Azul',
    85000.00,
    'Unisex',
    'USADO',
    'DISPONIBLE'
FROM seguridad.usuarios u
WHERE u.correo = 'vendedor.demo1@vint-demo.local'
  AND NOT EXISTS (SELECT 1 FROM catalogo.prendas WHERE titulo = 'Chaqueta Denim Vintage Azul');

INSERT INTO catalogo.imagenes_prendas (id_prenda, url_imagen, es_principal, orden)
SELECT
    p.id_prenda,
    '/media/prendas/demo_chaqueta_denim.jpg',
    TRUE,
    0
FROM catalogo.prendas p
WHERE p.titulo = 'Chaqueta Denim Vintage Azul'
  AND NOT EXISTS (SELECT 1 FROM catalogo.imagenes_prendas WHERE id_prenda = p.id_prenda);

INSERT INTO catalogo.prendas (
    id_usuario, id_categoria, id_marca, id_estado_prenda,
    titulo, descripcion, talla, color, precio, genero, condicion, estado_publicacion
)
SELECT
    u.id_usuario,
    (SELECT id_categoria FROM catalogo.categorias WHERE nombre = 'Camisetas' LIMIT 1),
    (SELECT id_marca FROM catalogo.marcas WHERE nombre = 'Nike' LIMIT 1),
    (SELECT id_estado_prenda FROM catalogo.estados_prenda WHERE codigo = 'BUEN_ESTADO' LIMIT 1),
    'Camiseta Deportiva Retro Gris',
    'Prenda de entrenamiento para pruebas de búsqueda, favoritos y flujo de compra.',
    'L',
    'Gris',
    42000.00,
    'Hombre',
    'USADO',
    'DISPONIBLE'
FROM seguridad.usuarios u
WHERE u.correo = 'vendedor.demo1@vint-demo.local'
  AND NOT EXISTS (SELECT 1 FROM catalogo.prendas WHERE titulo = 'Camiseta Deportiva Retro Gris');

INSERT INTO catalogo.imagenes_prendas (id_prenda, url_imagen, es_principal, orden)
SELECT
    p.id_prenda,
    '/media/prendas/demo_camiseta_retro.jpg',
    TRUE,
    0
FROM catalogo.prendas p
WHERE p.titulo = 'Camiseta Deportiva Retro Gris'
  AND NOT EXISTS (SELECT 1 FROM catalogo.imagenes_prendas WHERE id_prenda = p.id_prenda);

COMMIT;
