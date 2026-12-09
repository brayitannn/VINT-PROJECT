-- =============================================================================
-- 2a_preparar_carga.sql — Prepara una base RECIÉN CREADA para recibir los datos
-- de Supabase conservando sus IDs originales (TR-02).
--
-- Por qué existe:
--   1_up.sql inserta valores semilla (roles, permisos, categorías, marcas,
--   estados de prenda) para que un entorno nuevo, como el de capacitación,
--   funcione sin datos. En Supabase esos mismos catálogos tienen otros IDs
--   (p. ej. marca 1 = Nike, mientras 1_up crea 1 = 'Sin marca'). Si se cargan
--   encima, las prendas quedarían con la marca o el rol equivocado.
--   Este script vacía esos catálogos para cargarlos desde Supabase tal cual.
--
-- Seguridad:
--   Revisa TODAS las tablas de datos y se niega a ejecutarse (sin borrar nada)
--   si alguna tiene filas: solo sirve para la carga inicial sobre una base vacía.
--   PostgreSQL exige vaciar en la misma instrucción las tablas que referencian
--   a los catálogos; como se verificó que están vacías, no se pierde nada.
-- =============================================================================

BEGIN;

DO $$
DECLARE
    v_tabla TEXT;
    v_filas BIGINT;
    v_con_datos TEXT := '';
BEGIN
    FOREACH v_tabla IN ARRAY ARRAY[
        'seguridad.usuarios', 'seguridad.sanciones',
        'catalogo.prendas', 'catalogo.imagenes_prendas', 'catalogo.auditoria_precios',
        'ventas.carritos', 'ventas.carrito_detalle',
        'facturacion.facturas', 'facturacion.factura_detalle',
        'public.pedidos', 'public.favoritos', 'public.notificaciones', 'public.mensajes',
        'public.seguidores', 'public.vendedor_comentarios', 'public.eventos_usuario'
    ]
    LOOP
        EXECUTE format('SELECT COUNT(*) FROM %s', v_tabla) INTO v_filas;
        IF v_filas > 0 THEN
            v_con_datos := v_con_datos || format(' %s=%s', v_tabla, v_filas);
        END IF;
    END LOOP;

    IF v_con_datos <> '' THEN
        RAISE EXCEPTION
            'La base destino ya tiene datos:%. La carga inicial solo se hace sobre una base vacía. '
            'Para repetirla: ./migraciones/migrar.sh --rollback y luego --apply.',
            v_con_datos;
    END IF;
END $$;

-- Base vacía confirmada: quitar los valores semilla de los catálogos.
-- Se listan también las tablas (vacías) que los referencian, como exige PostgreSQL.
-- Sin CASCADE: si apareciera otra tabla dependiente no prevista, falla sin borrar.
TRUNCATE TABLE
    seguridad.rol_permisos, seguridad.permisos, seguridad.roles,
    seguridad.sanciones, seguridad.usuarios,
    catalogo.estados_prenda, catalogo.marcas, catalogo.categorias,
    catalogo.imagenes_prendas, catalogo.prendas,
    ventas.carrito_detalle, ventas.carritos,
    facturacion.factura_detalle, facturacion.facturas,
    public.pedidos, public.favoritos, public.notificaciones,
    public.seguidores, public.vendedor_comentarios
RESTART IDENTITY;

COMMIT;
