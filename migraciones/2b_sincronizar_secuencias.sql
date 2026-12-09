-- =============================================================================
-- 2b_sincronizar_secuencias.sql — Sincronización de secuencias tras carga (TR-02)
--
-- Reajusta todas las secuencias SERIAL / BIGSERIAL al valor máximo actual
-- para evitar errores de clave duplicada en nuevas inserciones post-migración.
-- =============================================================================

BEGIN;

DO $$
DECLARE
    r RECORD;
    max_val BIGINT;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('seguridad.roles',           'id_rol'),
            ('seguridad.permisos',        'id_permiso'),
            ('seguridad.usuarios',        'id_usuario'),
            ('seguridad.sanciones',       'id_sancion'),
            ('catalogo.categorias',       'id_categoria'),
            ('catalogo.marcas',           'id_marca'),
            ('catalogo.estados_prenda',   'id_estado_prenda'),
            ('catalogo.prendas',          'id_prenda'),
            ('catalogo.imagenes_prendas', 'id_imagen'),
            ('catalogo.auditoria_precios','id_auditoria'),
            ('ventas.carritos',           'id_carrito'),
            ('facturacion.facturas',      'id_factura'),
            ('public.notificaciones',     'id'),
            ('public.mensajes',           'id'),
            ('public.seguidores',         'id'),
            ('public.vendedor_comentarios','id'),
            ('public.eventos_usuario',    'id')
        ) AS t(tbl, col)
    LOOP
        EXECUTE format('SELECT COALESCE(MAX(%I), 0) FROM %s', r.col, r.tbl) INTO max_val;
        IF max_val > 0 THEN
            EXECUTE format(
                'SELECT setval(pg_get_serial_sequence(%L, %L), %s, true)',
                r.tbl, r.col, max_val
            );
        ELSE
            EXECUTE format(
                'SELECT setval(pg_get_serial_sequence(%L, %L), 1, false)',
                r.tbl, r.col
            );
        END IF;
    END LOOP;
END $$;

COMMIT;
