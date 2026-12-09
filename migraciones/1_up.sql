-- =============================================================================
-- 1_up.sql — Migración de esquema VINT hacia PostgreSQL 17 (TR-02)
--
-- Reconstruye la estructura completa de esquemas (seguridad, catalogo, ventas,
-- facturacion, public), tablas, restricciones, índices, vistas, funciones y
-- triggers SIN objetos exclusivos de Supabase (sin auth.*, storage.*, roles
-- anon/authenticated ni políticas RLS basadas en auth.uid()).
-- La autorización y control de acceso se gestionan en la API FastAPI.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── 1. ESQUEMAS ──────────────────────────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS seguridad;
CREATE SCHEMA IF NOT EXISTS catalogo;
CREATE SCHEMA IF NOT EXISTS ventas;
CREATE SCHEMA IF NOT EXISTS facturacion;

-- ── 2. ESQUEMA: seguridad ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS seguridad.roles (
    id_rol  SERIAL      PRIMARY KEY,
    nombre  VARCHAR(30) NOT NULL UNIQUE
);

INSERT INTO seguridad.roles (nombre)
VALUES ('ADMIN'), ('VENDEDOR'), ('COMPRADOR'), ('MODERADOR')
ON CONFLICT (nombre) DO NOTHING;

CREATE TABLE IF NOT EXISTS seguridad.permisos (
    id_permiso  SERIAL       PRIMARY KEY,
    nombre      VARCHAR(80)  NOT NULL UNIQUE,
    descripcion TEXT
);

INSERT INTO seguridad.permisos (nombre, descripcion)
VALUES
    ('gestionar_usuarios',  'Ver listado y modificar estado de usuarios registrados'),
    ('eliminar_usuarios',   'Eliminar permanentemente usuarios de la plataforma'),
    ('gestionar_roles',     'Crear, editar y eliminar roles del sistema'),
    ('asignar_permisos',    'Asignar y revocar permisos a los roles'),
    ('ver_dashboard_admin', 'Acceder al panel de administración')
ON CONFLICT (nombre) DO NOTHING;

CREATE TABLE IF NOT EXISTS seguridad.rol_permisos (
    id_rol      INT NOT NULL REFERENCES seguridad.roles(id_rol) ON DELETE CASCADE,
    id_permiso  INT NOT NULL REFERENCES seguridad.permisos(id_permiso) ON DELETE CASCADE,
    PRIMARY KEY (id_rol, id_permiso)
);

INSERT INTO seguridad.rol_permisos (id_rol, id_permiso)
SELECT r.id_rol, p.id_permiso
FROM seguridad.roles r
CROSS JOIN seguridad.permisos p
WHERE r.nombre = 'ADMIN'
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS seguridad.usuarios (
    id_usuario       SERIAL        PRIMARY KEY,
    id_auth_supabase UUID          UNIQUE,
    id_rol           INT           NOT NULL REFERENCES seguridad.roles(id_rol),
    primer_nombre    VARCHAR(60)   NOT NULL,
    segundo_nombre   VARCHAR(60),
    primer_apellido  VARCHAR(60)   NOT NULL,
    segundo_apellido VARCHAR(60),
    correo           VARCHAR(150)  NOT NULL UNIQUE,
    telefono         VARCHAR(20),
    contrasena       VARCHAR(255),
    password_hash    VARCHAR(255),
    username         VARCHAR(80)   UNIQUE,
    avatar_url       TEXT,
    descripcion      TEXT,
    ciudad           VARCHAR(100),
    fecha_registro   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    activo           BOOLEAN       NOT NULL DEFAULT TRUE,
    genero           VARCHAR(30),
    fecha_nacimiento DATE,
    CONSTRAINT ck_usuarios_correo CHECK (correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

-- Sanciones aplicadas por administradores (existe en Supabase con datos)
CREATE TABLE IF NOT EXISTS seguridad.sanciones (
    id_sancion    SERIAL       PRIMARY KEY,
    id_usuario    INT          NOT NULL REFERENCES seguridad.usuarios(id_usuario) ON DELETE CASCADE,
    admin_id      UUID,
    tipo          VARCHAR(50)  NOT NULL,
    razon         TEXT,
    fecha_sancion TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Tabla de staging para importación de usuarios exportados desde Supabase Auth
CREATE TABLE IF NOT EXISTS seguridad.usuarios_staging (
    id                 UUID PRIMARY KEY,
    email              TEXT NOT NULL,
    encrypted_password TEXT,
    raw_user_meta_data JSONB DEFAULT '{}'::jsonb,
    phone              TEXT,
    created_at         TIMESTAMPTZ DEFAULT NOW()
);

-- ── 3. ESQUEMA: catalogo ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS catalogo.categorias (
    id_categoria SERIAL       PRIMARY KEY,
    nombre       VARCHAR(50)  NOT NULL UNIQUE,
    descripcion  VARCHAR(200)
);

INSERT INTO catalogo.categorias (nombre)
VALUES
    ('Camisetas'), ('Pantalones'), ('Vestidos'), ('Chaquetas'),
    ('Zapatos'), ('Accesorios'), ('Ropa Interior'), ('Deportiva'),
    ('Abrigos'), ('Faldas')
ON CONFLICT (nombre) DO NOTHING;

CREATE TABLE IF NOT EXISTS catalogo.marcas (
    id_marca SERIAL      PRIMARY KEY,
    nombre   VARCHAR(50) NOT NULL UNIQUE
);

INSERT INTO catalogo.marcas (nombre)
VALUES ('Sin marca'), ('Otra')
ON CONFLICT (nombre) DO NOTHING;

CREATE TABLE IF NOT EXISTS catalogo.estados_prenda (
    id_estado_prenda SERIAL      PRIMARY KEY,
    nombre           VARCHAR(50) NOT NULL UNIQUE,
    codigo           VARCHAR(50) NOT NULL UNIQUE,
    descripcion      TEXT,
    orden            INT         NOT NULL DEFAULT 0,
    activo           BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO catalogo.estados_prenda (nombre, codigo, descripcion, orden, activo)
VALUES
    ('Nuevo con etiqueta', 'NUEVO_CON_ETIQUETA', 'Prenda jamás usada que conserva sus etiquetas originales de fábrica.', 1, TRUE),
    ('Nuevo sin etiqueta', 'NUEVO_SIN_ETIQUETA', 'Prenda nueva sin uso, pero sin la etiqueta original de tienda.', 2, TRUE),
    ('Excelente estado',   'EXCELENTE_ESTADO',   'Prenda usada en contadas ocasiones, sin marcas visibles de desgaste.', 3, TRUE),
    ('Buen estado',        'BUEN_ESTADO',        'Prenda con uso moderado, bien conservada y sin defectos funcionales.', 4, TRUE),
    ('Aceptable',          'ACEPTABLE',          'Prenda con signos evidentes de uso o desgaste leve.', 5, TRUE),
    ('Regular',            'REGULAR',            'Prenda con desgaste notorio, detalles estéticos o para restaurar.', 6, TRUE)
ON CONFLICT (codigo) DO UPDATE SET
    nombre      = EXCLUDED.nombre,
    descripcion = EXCLUDED.descripcion,
    orden       = EXCLUDED.orden,
    activo      = EXCLUDED.activo;

CREATE TABLE IF NOT EXISTS catalogo.prendas (
    id_prenda          SERIAL         PRIMARY KEY,
    id_usuario         INT            NOT NULL REFERENCES seguridad.usuarios(id_usuario),
    id_categoria       INT            REFERENCES catalogo.categorias(id_categoria),
    id_marca           INT            REFERENCES catalogo.marcas(id_marca),
    otra_marca         VARCHAR(100),
    id_estado_prenda   INT            REFERENCES catalogo.estados_prenda(id_estado_prenda),
    titulo             VARCHAR(100)   NOT NULL,
    descripcion        VARCHAR(400)   NOT NULL,
    talla              VARCHAR(20)    NOT NULL,
    color              VARCHAR(30),
    precio             DECIMAL(12,2)  NOT NULL,
    genero             VARCHAR(20),
    condicion          VARCHAR(20)    NOT NULL DEFAULT 'USADO',
    estado_publicacion VARCHAR(20)    NOT NULL DEFAULT 'DISPONIBLE',
    fecha_publicacion  TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    -- Misma regla de título que la base actual en Supabase (ck_titulo).
    -- No se replica ck_condicion: en producción existen valores 'Regular' y 'Aceptable'.
    CONSTRAINT ck_titulo         CHECK (LENGTH(titulo) BETWEEN 3 AND 100 AND titulo ~ '^[A-Za-z0-9áéíóúÁÉÍÓÚñÑ .+:\-]+$'),
    CONSTRAINT ck_prendas_precio CHECK (precio >= 1000),
    CONSTRAINT ck_prendas_estado CHECK (estado_publicacion IN ('DISPONIBLE', 'VENDIDA', 'PAUSADA')),
    CONSTRAINT ck_prendas_genero CHECK (genero IS NULL OR genero IN ('Hombre', 'Mujer', 'Unisex', 'Niño', 'Niña', 'Niños'))
);

CREATE TABLE IF NOT EXISTS catalogo.imagenes_prendas (
    id_imagen    SERIAL       PRIMARY KEY,
    id_prenda    INT          NOT NULL REFERENCES catalogo.prendas(id_prenda) ON DELETE CASCADE,
    url_imagen   VARCHAR(500) NOT NULL,
    es_principal BOOLEAN      NOT NULL DEFAULT FALSE,
    orden        SMALLINT     NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS catalogo.auditoria_precios (
    id_auditoria    SERIAL      PRIMARY KEY,
    id_prenda       INT         NOT NULL,
    precio_anterior DECIMAL(12,2),
    precio_nuevo    DECIMAL(12,2),
    fecha_cambio    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    usuario_db      VARCHAR     NOT NULL DEFAULT CURRENT_USER
);

-- ── 4. ESQUEMA: ventas ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ventas.carritos (
    id_carrito     SERIAL      PRIMARY KEY,
    id_comprador   INT         NOT NULL REFERENCES seguridad.usuarios(id_usuario),
    estado         VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_carritos_estado CHECK (estado IN ('ACTIVO', 'COMPRADO', 'CANCELADO'))
);

CREATE TABLE IF NOT EXISTS ventas.carrito_detalle (
    id_carrito     INT           NOT NULL REFERENCES ventas.carritos(id_carrito) ON DELETE CASCADE,
    id_prenda      INT           NOT NULL REFERENCES catalogo.prendas(id_prenda),
    precio         DECIMAL(12,2) NOT NULL CHECK (precio >= 0),
    fecha_agregado TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT pk_carrito_prendas   PRIMARY KEY (id_carrito, id_prenda),
    CONSTRAINT uq_prenda_en_carrito UNIQUE (id_prenda)
);

-- ── 5. ESQUEMA: facturacion ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS facturacion.facturas (
    id_factura     SERIAL        PRIMARY KEY,
    id_carrito     INT           NOT NULL REFERENCES ventas.carritos(id_carrito),
    numero_factura VARCHAR(30)   NOT NULL UNIQUE,
    subtotal       DECIMAL(12,2) NOT NULL CHECK (subtotal >= 0),
    total          DECIMAL(12,2) NOT NULL CHECK (total >= 0),
    fecha_factura  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    metodo_pago    VARCHAR(20)   NOT NULL CHECK (metodo_pago IN ('EFECTIVO', 'TARJETA', 'TRANSFERENCIA')),
    estado_factura VARCHAR(20)   NOT NULL DEFAULT 'PAGADA' CHECK (estado_factura IN ('PAGADA', 'ANULADA'))
);

CREATE TABLE IF NOT EXISTS facturacion.factura_detalle (
    id_factura      INT           NOT NULL REFERENCES facturacion.facturas(id_factura) ON DELETE CASCADE,
    id_prenda       INT           NOT NULL REFERENCES catalogo.prendas(id_prenda),
    precio_unitario DECIMAL(12,2) NOT NULL CHECK (precio_unitario >= 0),
    CONSTRAINT pk_factura_detalle PRIMARY KEY (id_factura, id_prenda)
);

-- ── 6. ESQUEMA: public (tablas operativas usadas por FastAPI y Next.js) ─────
CREATE TABLE IF NOT EXISTS public.pedidos (
    id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID          NOT NULL REFERENCES seguridad.usuarios(id_auth_supabase),
    vendedor_id     UUID          NOT NULL REFERENCES seguridad.usuarios(id_auth_supabase),
    -- Sin FK a catalogo.prendas (igual que en Supabase): el pedido es una copia de
    -- lo vendido (título, imagen, precio) y debe sobrevivir si el vendedor borra
    -- la prenda. Con FK, borrar una prenda con pedidos fallaría.
    id_prenda       INT           NOT NULL,
    titulo_prenda   VARCHAR(150),
    imagen_prenda   TEXT,
    precio          DECIMAL(12,2) NOT NULL CHECK (precio >= 0),
    total           DECIMAL(12,2) NOT NULL CHECK (total >= 0),
    estado          VARCHAR(30)   NOT NULL DEFAULT 'completado',
    metodo_pago     VARCHAR(30)   NOT NULL DEFAULT 'simulado',
    direccion_envio JSONB         DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.favoritos (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID        NOT NULL REFERENCES seguridad.usuarios(id_auth_supabase) ON DELETE CASCADE,
    id_prenda  INT         NOT NULL REFERENCES catalogo.prendas(id_prenda) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_favorito_usuario_prenda UNIQUE (id_usuario, id_prenda)
);

CREATE TABLE IF NOT EXISTS public.notificaciones (
    id         BIGSERIAL   PRIMARY KEY,
    usuario_id UUID        NOT NULL REFERENCES seguridad.usuarios(id_auth_supabase) ON DELETE CASCADE,
    tipo       VARCHAR(40) NOT NULL,
    titulo     TEXT        NOT NULL,
    cuerpo     TEXT,
    leida      BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mensajes (
    id              BIGSERIAL   PRIMARY KEY,
    remitente_id    TEXT        NOT NULL,
    destinatario_id TEXT        NOT NULL,
    contenido       TEXT        NOT NULL,
    leido           BOOLEAN     NOT NULL DEFAULT FALSE,
    fecha           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.seguidores (
    id          BIGSERIAL   PRIMARY KEY,
    id_seguidor UUID        NOT NULL REFERENCES seguridad.usuarios(id_auth_supabase) ON DELETE CASCADE,
    id_seguido  UUID        NOT NULL REFERENCES seguridad.usuarios(id_auth_supabase) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_seguidores UNIQUE (id_seguidor, id_seguido)
);

CREATE TABLE IF NOT EXISTS public.vendedor_comentarios (
    id           BIGSERIAL   PRIMARY KEY,
    vendedor_id  TEXT        NOT NULL,
    autor_id     UUID        NOT NULL REFERENCES seguridad.usuarios(id_auth_supabase) ON DELETE CASCADE,
    autor_nombre VARCHAR(150),
    autor_avatar TEXT,
    calificacion SMALLINT    NOT NULL CHECK (calificacion BETWEEN 1 AND 5),
    contenido    TEXT        NOT NULL,
    fecha        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.eventos_usuario (
    id         BIGSERIAL   PRIMARY KEY,
    tipo       VARCHAR(50) NOT NULL,
    id_usuario TEXT        NOT NULL,
    id_prenda  TEXT,
    termino    TEXT,
    categoria  TEXT,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()  -- mismo nombre que en Supabase
);

-- ── 7. ÍNDICES ───────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_usuarios_auth_id       ON seguridad.usuarios(id_auth_supabase);
CREATE INDEX IF NOT EXISTS idx_usuarios_correo        ON seguridad.usuarios(correo);
CREATE INDEX IF NOT EXISTS idx_usuarios_username      ON seguridad.usuarios(username);
CREATE INDEX IF NOT EXISTS idx_sanciones_usuario      ON seguridad.sanciones(id_usuario);

CREATE INDEX IF NOT EXISTS idx_prendas_categoria      ON catalogo.prendas(id_categoria);
CREATE INDEX IF NOT EXISTS idx_prendas_usuario        ON catalogo.prendas(id_usuario);
CREATE INDEX IF NOT EXISTS idx_prendas_estado         ON catalogo.prendas(estado_publicacion);
CREATE INDEX IF NOT EXISTS idx_prendas_condicion      ON catalogo.prendas(condicion);
CREATE INDEX IF NOT EXISTS idx_prendas_precio         ON catalogo.prendas(precio);
CREATE INDEX IF NOT EXISTS idx_prendas_genero         ON catalogo.prendas(genero);
CREATE INDEX IF NOT EXISTS idx_prendas_estado_prenda  ON catalogo.prendas(id_estado_prenda);

CREATE INDEX IF NOT EXISTS idx_imagenes_prenda        ON catalogo.imagenes_prendas(id_prenda);
CREATE INDEX IF NOT EXISTS idx_carrito_comprador      ON ventas.carritos(id_comprador);
CREATE INDEX IF NOT EXISTS idx_carrito_estado         ON ventas.carritos(estado);

CREATE INDEX IF NOT EXISTS idx_pedidos_user_id        ON public.pedidos(user_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_vendedor_id    ON public.pedidos(vendedor_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_id_prenda      ON public.pedidos(id_prenda);
CREATE INDEX IF NOT EXISTS idx_favoritos_usuario      ON public.favoritos(id_usuario);
CREATE INDEX IF NOT EXISTS idx_notif_usuario_leida    ON public.notificaciones(usuario_id, leida);
CREATE INDEX IF NOT EXISTS idx_mensajes_rem_dest      ON public.mensajes(remitente_id, destinatario_id);
CREATE INDEX IF NOT EXISTS idx_seguidores_seguido     ON public.seguidores(id_seguido);
CREATE INDEX IF NOT EXISTS idx_comentarios_vendedor   ON public.vendedor_comentarios(vendedor_id);

-- ── 8. VISTAS ────────────────────────────────────────────────────────────────
CREATE OR REPLACE VIEW catalogo.v_catalogo_publico AS
SELECT
    p.id_prenda,
    p.titulo,
    p.descripcion,
    cat.nombre                                                     AS categoria,
    COALESCE(NULLIF(TRIM(p.otra_marca), ''), m.nombre, 'Sin marca') AS marca,
    p.otra_marca,
    p.talla,
    p.color,
    p.precio,
    p.genero,
    COALESCE(ep.nombre, p.condicion)                               AS condicion,
    p.id_estado_prenda,
    p.estado_publicacion,
    p.fecha_publicacion,
    TRIM(u.primer_nombre || ' ' || u.primer_apellido)              AS vendedor,
    u.correo                                                       AS correo_vendedor,
    u.username                                                     AS username_vendedor,
    u.id_auth_supabase                                             AS id_auth_vendedor,
    i.url_imagen                                                   AS imagen_principal,
    u.avatar_url                                                   AS avatar_vendedor
FROM catalogo.prendas p
LEFT JOIN catalogo.categorias       cat ON cat.id_categoria     = p.id_categoria
LEFT JOIN catalogo.marcas           m   ON m.id_marca           = p.id_marca
LEFT JOIN catalogo.estados_prenda   ep  ON ep.id_estado_prenda  = p.id_estado_prenda
JOIN      seguridad.usuarios        u   ON u.id_usuario         = p.id_usuario
LEFT JOIN catalogo.imagenes_prendas i   ON i.id_prenda          = p.id_prenda
                                       AND i.es_principal       = TRUE
WHERE p.estado_publicacion = 'DISPONIBLE';

CREATE OR REPLACE VIEW public.v_catalogo_publico AS
SELECT * FROM catalogo.v_catalogo_publico;

CREATE OR REPLACE VIEW public.v_usuarios_publico AS
SELECT
    u.id_usuario,
    u.id_auth_supabase,
    u.correo,
    u.primer_nombre,
    u.primer_apellido,
    TRIM(u.primer_nombre || ' ' || COALESCE(u.primer_apellido, '')) AS nombre_completo,
    u.username,
    u.avatar_url,
    u.descripcion,
    u.ciudad,
    u.fecha_registro,
    GREATEST(
        (SELECT COUNT(*) FROM public.pedidos ped
         WHERE ped.vendedor_id = u.id_auth_supabase AND ped.estado = 'completado'),
        (SELECT COUNT(*) FROM catalogo.prendas pr
         WHERE pr.id_usuario = u.id_usuario AND pr.estado_publicacion = 'VENDIDA')
    )::BIGINT AS ventas_exitosas
FROM seguridad.usuarios u
WHERE u.activo = TRUE;

CREATE OR REPLACE VIEW catalogo.v_prendas_imagenes AS
SELECT
    p.id_prenda,
    p.titulo,
    p.precio,
    p.estado_publicacion,
    i.id_imagen,
    i.url_imagen,
    i.es_principal,
    i.orden
FROM catalogo.prendas p
JOIN catalogo.imagenes_prendas i ON i.id_prenda = p.id_prenda
ORDER BY p.id_prenda, i.orden;

CREATE OR REPLACE VIEW ventas.v_carrito_activo AS
SELECT
    c.id_carrito,
    u.id_usuario,
    TRIM(u.primer_nombre || ' ' || u.primer_apellido) AS comprador,
    u.correo,
    COUNT(cd.id_prenda)                               AS cantidad_items,
    SUM(cd.precio)                                    AS total_carrito,
    c.fecha_creacion,
    EXTRACT(DAY FROM NOW() - c.fecha_creacion)        AS dias_abierto
FROM ventas.carritos c
JOIN seguridad.usuarios      u  ON u.id_usuario = c.id_comprador
JOIN ventas.carrito_detalle  cd ON cd.id_carrito = c.id_carrito
WHERE c.estado = 'ACTIVO'
GROUP BY c.id_carrito, u.id_usuario, u.primer_nombre, u.primer_apellido, u.correo, c.fecha_creacion;

CREATE OR REPLACE VIEW facturacion.v_historial_ventas AS
SELECT
    f.id_factura,
    f.numero_factura,
    f.fecha_factura,
    f.metodo_pago,
    f.estado_factura,
    TRIM(uc.primer_nombre || ' ' || uc.primer_apellido) AS comprador,
    uc.correo                                           AS correo_comprador,
    p.titulo                                            AS prenda,
    cat.nombre                                          AS categoria,
    COALESCE(NULLIF(TRIM(p.otra_marca), ''), m.nombre)  AS marca,
    TRIM(uv.primer_nombre || ' ' || uv.primer_apellido) AS vendedor,
    fd.precio_unitario,
    f.total
FROM facturacion.facturas          f
JOIN facturacion.factura_detalle   fd  ON fd.id_factura    = f.id_factura
JOIN catalogo.prendas              p   ON p.id_prenda      = fd.id_prenda
LEFT JOIN catalogo.categorias      cat ON cat.id_categoria = p.id_categoria
LEFT JOIN catalogo.marcas          m   ON m.id_marca       = p.id_marca
JOIN seguridad.usuarios            uv  ON uv.id_usuario    = p.id_usuario
JOIN ventas.carritos               c   ON c.id_carrito     = f.id_carrito
JOIN seguridad.usuarios            uc  ON uc.id_usuario    = c.id_comprador;

CREATE OR REPLACE VIEW seguridad.v_dashboard_vendedores AS
SELECT
    u.id_usuario,
    TRIM(u.primer_nombre || ' ' || u.primer_apellido)                         AS vendedor,
    u.correo,
    COUNT(p.id_prenda)                                                        AS total_publicadas,
    COUNT(p.id_prenda) FILTER (WHERE p.estado_publicacion = 'DISPONIBLE')     AS disponibles,
    COUNT(p.id_prenda) FILTER (WHERE p.estado_publicacion = 'VENDIDA')        AS vendidas,
    COUNT(p.id_prenda) FILTER (WHERE p.estado_publicacion = 'PAUSADA')        AS pausadas,
    COALESCE(SUM(ped.precio) FILTER (WHERE ped.estado = 'completado'), 0)     AS ingresos_totales,
    ROUND(COALESCE(AVG(ped.precio) FILTER (WHERE ped.estado = 'completado'), 0), 0) AS precio_promedio_vendido
FROM seguridad.usuarios u
LEFT JOIN catalogo.prendas p   ON p.id_usuario   = u.id_usuario
LEFT JOIN public.pedidos   ped ON ped.id_prenda  = p.id_prenda
GROUP BY u.id_usuario, u.primer_nombre, u.primer_apellido, u.correo;

CREATE OR REPLACE VIEW facturacion.v_kpis_plataforma AS
SELECT
    (SELECT COUNT(*) FROM seguridad.usuarios WHERE activo = TRUE)                AS usuarios_activos,
    (SELECT COUNT(*) FROM catalogo.prendas WHERE estado_publicacion = 'DISPONIBLE') AS prendas_disponibles,
    (SELECT COUNT(*) FROM catalogo.prendas WHERE estado_publicacion = 'VENDIDA')    AS prendas_vendidas,
    (SELECT COUNT(*) FROM public.pedidos WHERE estado = 'completado')               AS pedidos_completados,
    (SELECT COALESCE(SUM(precio), 0) FROM public.pedidos WHERE estado = 'completado') AS ingresos_totales;

-- ── 9. FUNCIONES Y TRIGGERS (sin auth.uid()) ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_id_usuario_por_correo(p_correo VARCHAR)
RETURNS INT
LANGUAGE sql STABLE AS $$
    SELECT id_usuario
    FROM seguridad.usuarios
    WHERE LOWER(correo) = LOWER(TRIM(p_correo))
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_catalogo_publico()
RETURNS SETOF catalogo.v_catalogo_publico
LANGUAGE sql STABLE AS $$
    SELECT * FROM catalogo.v_catalogo_publico
    ORDER BY fecha_publicacion DESC;
$$;

CREATE OR REPLACE FUNCTION public.actualizar_mi_perfil_vint(
    p_id_auth     UUID,
    p_nombre      TEXT DEFAULT NULL,
    p_username    TEXT DEFAULT NULL,
    p_descripcion TEXT DEFAULT NULL,
    p_avatar_url  TEXT DEFAULT NULL,
    p_ciudad      TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE
    v_partes TEXT[];
BEGIN
    IF p_nombre IS NOT NULL AND LENGTH(TRIM(p_nombre)) > 0 THEN
        v_partes := regexp_split_to_array(TRIM(p_nombre), '\s+');
        UPDATE seguridad.usuarios
        SET
            primer_nombre    = COALESCE(NULLIF(v_partes[1], ''), primer_nombre),
            segundo_nombre   = CASE WHEN array_length(v_partes, 1) >= 3 THEN v_partes[2] ELSE NULL END,
            primer_apellido  = CASE
                                   WHEN array_length(v_partes, 1) >= 3 THEN v_partes[3]
                                   WHEN array_length(v_partes, 1) = 2  THEN v_partes[2]
                                   ELSE primer_apellido
                               END,
            segundo_apellido = CASE WHEN array_length(v_partes, 1) >= 4 THEN array_to_string(v_partes[4:], ' ') ELSE NULL END
        WHERE id_auth_supabase = p_id_auth;
    END IF;

    UPDATE seguridad.usuarios
    SET
        username    = COALESCE(NULLIF(LOWER(TRIM(p_username)), ''), username),
        descripcion = COALESCE(p_descripcion, descripcion),
        avatar_url  = COALESCE(NULLIF(TRIM(p_avatar_url), ''), avatar_url),
        ciudad      = COALESCE(NULLIF(TRIM(p_ciudad), ''), ciudad)
    WHERE id_auth_supabase = p_id_auth;
END;
$$;

CREATE OR REPLACE FUNCTION seguridad.fn_calcular_edad(p_fecha_nacimiento DATE)
RETURNS INT
LANGUAGE sql STABLE AS $$
    SELECT EXTRACT(YEAR FROM AGE(CURRENT_DATE, p_fecha_nacimiento))::INT;
$$;

CREATE OR REPLACE FUNCTION catalogo.tg_fn_auditoria_precio()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.precio IS DISTINCT FROM NEW.precio THEN
        INSERT INTO catalogo.auditoria_precios (id_prenda, precio_anterior, precio_nuevo)
        VALUES (NEW.id_prenda, OLD.precio, NEW.precio);
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tg_auditoria_precio ON catalogo.prendas;
CREATE TRIGGER tg_auditoria_precio
AFTER UPDATE OF precio ON catalogo.prendas
FOR EACH ROW EXECUTE FUNCTION catalogo.tg_fn_auditoria_precio();

CREATE OR REPLACE FUNCTION seguridad.tg_fn_validar_correo_unico()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.correo := LOWER(TRIM(NEW.correo));
    IF EXISTS (
        SELECT 1 FROM seguridad.usuarios
        WHERE LOWER(correo) = NEW.correo AND id_usuario <> NEW.id_usuario
    ) THEN
        RAISE EXCEPTION 'El correo % ya está en uso por otro usuario.', NEW.correo;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tg_validar_correo_unico ON seguridad.usuarios;
CREATE TRIGGER tg_validar_correo_unico
BEFORE UPDATE OF correo ON seguridad.usuarios
FOR EACH ROW EXECUTE FUNCTION seguridad.tg_fn_validar_correo_unico();

COMMIT;
