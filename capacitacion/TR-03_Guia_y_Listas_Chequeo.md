# Guía Operativa y Listas de Chequeo de Capacitación (`TR-03`)

## 1. Despliegue del entorno aislado de capacitación
```bash
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d
```
No requiere archivo `.env`: usa valores de demostración (`vint_cap_user` / `vint_capacitacion`, puerto `5434` solo en `127.0.0.1`) y carga `seed_anonimizado.sql` con cuentas ficticias `@vint-demo.local`.

**Alcance:** el entorno aislado contiene solo la base de datos. Lo usa el **rol D (técnico)**. Los roles A, B y C practican en la web con **cuentas de prueba creadas en la sesión**, que el administrador desactiva al final. En ningún caso se usan cuentas ni datos personales reales (Ley 1581).
Para reiniciar el entorno limpio entre sesiones:
```bash
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d
```

---

## 2. Lista de chequeo práctica por rol

### Rol A: Comprador
- [ ] Registrarse en la web con un correo de prueba como **comprador** (cuenta creada para la sesión).
- [ ] Explorar el catálogo y filtrar por categoría, talla, género y rango de precio.
- [ ] Agregar y quitar una prenda de favoritos (`/favoritos`).
- [ ] Iniciar conversación con un vendedor desde el modal de detalle.
- [ ] Completar flujo de checkout simulado y verificar creación del pedido en "Mis Compras".
- [ ] Probar cancelación de pedido y verificar que la prenda regresa a estado `DISPONIBLE`.

### Rol B: Vendedor
- [ ] Registrarse en la web con un correo de prueba como **vendedor** (cuenta creada para la sesión).
- [ ] Publicar una prenda seleccionando categoría, marca (incluyendo opción "Otra") y condición normalizada (`estados_prenda`).
- [ ] Subir la imagen principal y verificar que se visualiza en el catálogo.
- [ ] Editar precio/estado (`DISPONIBLE` / `PAUSADA`) y consultar métricas en Dashboard Vendedor.
- [ ] Descargar reporte mensual en PDF y Excel (`/api/vendedor/reportes/pdf` y `/excel`).

### Rol C: Administrador de plataforma
- [ ] Usar la sesión de administrador del facilitador.
- [ ] Listar usuarios con búsqueda y filtros por rol/estado (`GET /api/admin/users`).
- [ ] Desactivar las cuentas de prueba creadas en la sesión (`PATCH /api/admin/users`).
- [ ] Consultar roles y matriz de permisos (`GET /api/admin/roles`, `GET /api/admin/permissions`).

### Rol D: Administrador técnico / DBA (Simulacro de restauración `TR-01`)
- [ ] Verificar estado de `vint_db`, `vint_backup`, `vint_api` y `vint_db_capacitacion` (`docker ps`).
- [ ] Consultar la base aislada y comprobar que solo hay cuentas ficticias:
  `docker exec -e PGPASSWORD=vint_cap_demo_2026 vint_db_capacitacion psql -U vint_cap_user -d vint_capacitacion -c "SELECT correo, activo FROM seguridad.usuarios;"`
- [ ] Ejecutar respaldo manual de prueba dentro de `vint_backup` (`/bin/sh /respaldo.sh`).
- [ ] Validar archivo `.dump` generado con su `.sha256` (`sha256sum -c`).
- [ ] Ejecutar simulacro completo en proyecto aislado, midiendo el tiempo (RTO):
  `time ./infra/scripts/simulacro_restauracion.sh`
- [ ] Verificar conteos de tablas restauradas y limpieza final del entorno `vint-simulacro`.
- [ ] Apagar y eliminar el entorno de capacitación (`docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v`).

---

Material de la sesión (agenda, pre-test y post-test, encuesta y asistencia): `docs/CONTENIDO_DOCUMENTOS_TR.md`, secciones C y D.
