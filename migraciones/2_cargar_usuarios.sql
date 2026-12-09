-- =============================================================================
-- 2_cargar_usuarios.sql — Integra las cuentas de Supabase Auth en
-- seguridad.usuarios (TR-02)
--
-- Origen:  seguridad.usuarios_staging (exportado de auth.users)
-- Destino: seguridad.usuarios (ya cargada desde Supabase con sus id_usuario
--          originales; ver tablas_migracion.txt, fase "base")
--
-- Reglas:
--   1. Conserva el UUID de la cuenta (staging.id -> id_auth_supabase).
--   2. Normaliza el correo con lower(trim(email)).
--   3. Copia el hash bcrypt ($2a$) sin tocarlo en password_hash.
--   4. Unifica duplicados por correo (se conserva la cuenta más antigua).
--   5. Perfil existente (mismo UUID): solo recibe el hash. NO se sobrescriben
--      nombre, rol ni demás datos que el usuario editó en su perfil.
--   6. Perfil sin cuenta vinculada pero con el mismo correo: se vincula.
--   7. Cuenta sin perfil: se crea el perfil con nombre y rol de
--      raw_user_meta_data ('nombre'/'name'/'full_name', 'rol'/'role').
--   8. Cuentas de prueba (@test, @example., "lorem ipsum") se dejan con
--      activo = FALSE: no pueden iniciar sesión, pero sus pedidos y prendas se
--      conservan sin romper llaves foráneas.
-- Al final muestra un resumen y avisa si alguna cuenta quedó sin perfil.
-- =============================================================================

BEGIN;

-- 1. Cuentas normalizadas y sin duplicados por correo
CREATE TEMP TABLE tmp_cuentas ON COMMIT DROP AS
SELECT DISTINCT ON (LOWER(TRIM(s.email)))
    s.id                                   AS id_auth,
    LOWER(TRIM(s.email))                   AS correo,
    s.encrypted_password                   AS hash,
    COALESCE(s.raw_user_meta_data, '{}'::jsonb) AS meta,
    s.phone,
    COALESCE(s.created_at, NOW())          AS creado
FROM seguridad.usuarios_staging s
WHERE s.email IS NOT NULL
  AND TRIM(s.email) <> ''
  AND LOWER(TRIM(s.email)) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
ORDER BY LOWER(TRIM(s.email)), s.created_at NULLS LAST, s.id;

-- 2. Perfiles que ya tienen la cuenta vinculada: solo el hash
UPDATE seguridad.usuarios u
SET password_hash = c.hash
FROM tmp_cuentas c
WHERE u.id_auth_supabase = c.id_auth;

-- 3. Perfiles sin cuenta vinculada pero con el mismo correo: vincular
UPDATE seguridad.usuarios u
SET id_auth_supabase = c.id_auth,
    password_hash    = c.hash
FROM tmp_cuentas c
WHERE u.id_auth_supabase IS NULL
  AND LOWER(TRIM(u.correo)) = c.correo
  AND NOT EXISTS (SELECT 1 FROM seguridad.usuarios x WHERE x.id_auth_supabase = c.id_auth);

-- 4. Cuentas sin perfil: crear el perfil
WITH nuevas AS (
    SELECT
        c.*,
        regexp_split_to_array(
            regexp_replace(
                COALESCE(
                    NULLIF(TRIM(c.meta->>'nombre'), ''),
                    NULLIF(TRIM(c.meta->>'name'), ''),
                    NULLIF(TRIM(c.meta->>'full_name'), ''),
                    NULLIF(TRIM(COALESCE(c.meta->>'primer_nombre', '') || ' ' || COALESCE(c.meta->>'primer_apellido', '')), ''),
                    split_part(c.correo, '@', 1)
                ),
                '\s+', ' ', 'g'
            ),
            ' '
        ) AS partes,
        CASE LOWER(TRIM(COALESCE(NULLIF(c.meta->>'rol', ''), NULLIF(c.meta->>'role', ''), 'comprador')))
            WHEN 'admin'     THEN 'ADMIN'
            WHEN 'vendedor'  THEN 'VENDEDOR'
            WHEN 'seller'    THEN 'VENDEDOR'
            ELSE 'COMPRADOR'
        END AS rol_nombre,
        NULLIF(LOWER(TRIM(REPLACE(COALESCE(c.meta->>'username', ''), '@', ''))), '') AS username_meta
    FROM tmp_cuentas c
    WHERE NOT EXISTS (SELECT 1 FROM seguridad.usuarios u WHERE u.id_auth_supabase = c.id_auth)
      AND NOT EXISTS (SELECT 1 FROM seguridad.usuarios u WHERE LOWER(TRIM(u.correo)) = c.correo)
),
con_username AS (
    -- El username es UNIQUE: se deja NULL si ya está tomado o se repite
    SELECT
        n.*,
        CASE
            WHEN n.username_meta IS NULL THEN NULL
            WHEN EXISTS (SELECT 1 FROM seguridad.usuarios u WHERE u.username = n.username_meta) THEN NULL
            WHEN ROW_NUMBER() OVER (PARTITION BY n.username_meta ORDER BY n.creado) > 1 THEN NULL
            ELSE LEFT(n.username_meta, 80)
        END AS username_final
    FROM nuevas n
)
INSERT INTO seguridad.usuarios (
    id_auth_supabase, id_rol, primer_nombre, segundo_nombre, primer_apellido,
    segundo_apellido, correo, telefono, password_hash, username, avatar_url,
    descripcion, ciudad, fecha_registro, activo, genero
)
SELECT
    n.id_auth,
    r.id_rol,
    LEFT(COALESCE(NULLIF(n.partes[1], ''), 'Usuario'), 60),
    CASE WHEN array_length(n.partes, 1) >= 3 THEN LEFT(n.partes[2], 60) END,
    LEFT(CASE
        WHEN array_length(n.partes, 1) >= 3 THEN n.partes[3]
        WHEN array_length(n.partes, 1) = 2  THEN n.partes[2]
        ELSE 'VINT'
    END, 60),
    CASE WHEN array_length(n.partes, 1) >= 4 THEN LEFT(array_to_string(n.partes[4:], ' '), 60) END,
    LEFT(n.correo, 150),
    LEFT(NULLIF(TRIM(COALESCE(n.phone, n.meta->>'telefono')), ''), 20),
    n.hash,
    n.username_final,
    NULLIF(TRIM(n.meta->>'avatar_url'), ''),
    NULLIF(TRIM(n.meta->>'descripcion'), ''),
    LEFT(NULLIF(TRIM(COALESCE(n.meta->>'ciudad', n.meta->>'location')), ''), 100),
    n.creado,
    TRUE,
    LEFT(NULLIF(TRIM(n.meta->>'genero'), ''), 30)
FROM con_username n
JOIN seguridad.roles r ON UPPER(r.nombre) = n.rol_nombre
ON CONFLICT DO NOTHING;

-- 5. Cuentas de prueba: desactivadas (se conservan por integridad referencial)
UPDATE seguridad.usuarios
SET activo = FALSE
WHERE correo ~* '@test(\.|$)|@example\.'
   OR (primer_nombre || ' ' || primer_apellido) ~* 'lorem|ipsum';

-- 6. Resumen y control
DO $$
DECLARE
    v_cuentas      INT;
    v_con_hash     INT;
    v_sin_perfil   INT;
    v_desactivados INT;
BEGIN
    SELECT COUNT(*) INTO v_cuentas FROM tmp_cuentas;
    SELECT COUNT(*) INTO v_con_hash FROM seguridad.usuarios WHERE password_hash IS NOT NULL;
    SELECT COUNT(*) INTO v_sin_perfil
    FROM tmp_cuentas c
    WHERE NOT EXISTS (SELECT 1 FROM seguridad.usuarios u WHERE u.id_auth_supabase = c.id_auth);
    SELECT COUNT(*) INTO v_desactivados
    FROM seguridad.usuarios
    WHERE activo = FALSE
      AND (correo ~* '@test(\.|$)|@example\.' OR (primer_nombre || ' ' || primer_apellido) ~* 'lorem|ipsum');

    RAISE NOTICE '[2_cargar_usuarios] cuentas únicas: %, perfiles con hash (pueden iniciar sesión): %, cuentas de prueba desactivadas: %',
        v_cuentas, v_con_hash, v_desactivados;
    IF v_sin_perfil > 0 THEN
        RAISE WARNING '[2_cargar_usuarios] % cuenta(s) quedaron sin perfil (conflicto de correo/username). Sus pedidos, favoritos y notificaciones se descartarán en la fase public; revisa el reporte de carga.', v_sin_perfil;
    END IF;
END $$;

COMMIT;
