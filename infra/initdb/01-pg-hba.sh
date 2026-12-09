#!/bin/sh
# =============================================================================
# 01-pg-hba.sh — Configuración inicial de autenticación scram-sha-256 y
# soporte para replicación / pg_basebackup en PostgreSQL 17 (TR-01).
# Se ejecuta automáticamente durante la primera inicialización de pgdata.
# =============================================================================
set -eu

PG_HBA="${PGDATA}/pg_hba.conf"

if [ -f "$PG_HBA" ]; then
    echo "[initdb] Configurando pg_hba.conf con scram-sha-256 para conexiones y replicación..."

    cat > "$PG_HBA" <<'EOF'
# TYPE  DATABASE        USER            ADDRESS                 METHOD
local   all             all                                     scram-sha-256
host    all             all             127.0.0.1/32            scram-sha-256
host    all             all             ::1/128                 scram-sha-256
host    all             all             10.0.0.0/8              scram-sha-256
host    all             all             172.16.0.0/12           scram-sha-256
host    all             all             192.168.0.0/16          scram-sha-256

# Soporte para replicación y respaldos físicos (pg_basebackup)
local   replication     all                                     scram-sha-256
host    replication     all             127.0.0.1/32            scram-sha-256
host    replication     all             ::1/128                 scram-sha-256
host    replication     all             10.0.0.0/8              scram-sha-256
host    replication     all             172.16.0.0/12           scram-sha-256
host    replication     all             192.168.0.0/16          scram-sha-256
EOF
fi

# Asegurar permisos sobre /wal si fue montado como bind-mount
if [ -d /wal ]; then
    chown -R postgres:postgres /wal || true
    chmod 700 /wal || true
fi
