# Guía Operativa y Listas de Chequeo de Capacitación (`TR-03`)

## 1. Despliegue del entorno aislado de capacitación
```bash
cp capacitacion/.env.example capacitacion/.env
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d
```
Para reiniciar el entorno limpio entre sesiones:
```bash
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion down -v
docker compose -f capacitacion/docker-compose.yml -p vint-capacitacion up -d
```

---

## 2. Lista de chequeo práctica por rol

### Rol A: Comprador
- [ ] Iniciar sesión con cuenta de capacitación (`comprador.demo1@vint-demo.local`).
- [ ] Explorar el catálogo y filtrar por categoría, talla, género y rango de precio.
- [ ] Agregar y quitar una prenda de favoritos (`/favoritos`).
- [ ] Iniciar conversación con un vendedor desde el modal de detalle.
- [ ] Completar flujo de checkout simulado y verificar creación del pedido en "Mis Compras".
- [ ] Probar cancelación de pedido y verificar que la prenda regresa a estado `DISPONIBLE`.

### Rol B: Vendedor
- [ ] Iniciar sesión con cuenta de vendedor (`vendedor.demo1@vint-demo.local`).
- [ ] Publicar una prenda seleccionando categoría, marca (incluyendo opción "Otra") y condición normalizada (`estados_prenda`).
- [ ] Subir imagen principal y verificar visualización desde `/media/`.
- [ ] Editar precio/estado (`DISPONIBLE` / `PAUSADA`) y consultar métricas en Dashboard Vendedor.
- [ ] Descargar reporte mensual en PDF y Excel (`/api/vendedor/reportes/pdf` y `/excel`).

### Rol C: Administrador de plataforma
- [ ] Iniciar sesión con cuenta `ADMIN` (`admin.capacitacion@vint-demo.local`).
- [ ] Listar usuarios con búsqueda y filtros por rol/estado (`GET /api/admin/users`).
- [ ] Activar/desactivar un usuario de prueba (`PATCH /api/admin/users`).
- [ ] Consultar roles y matriz de permisos (`GET /api/admin/roles`, `GET /api/admin/permissions`).

### Rol D: Administrador técnico / DBA (Simulacro de restauración `TR-01`)
- [ ] Verificar estado del contenedor `vint_db` y `vint_backup` (`docker ps`, `pg_isready`).
- [ ] Ejecutar respaldo manual de prueba dentro de `vint_backup` (`/bin/sh /respaldo.sh`).
- [ ] Validar archivo `.dump` generado con su `.sha256` (`sha256sum -c`).
- [ ] Ejecutar simulacro completo en proyecto aislado:
  `./infra/scripts/simulacro_restauracion.sh`
- [ ] Verificar conteos de tablas restauradas y limpieza final del entorno `vint-simulacro`.
