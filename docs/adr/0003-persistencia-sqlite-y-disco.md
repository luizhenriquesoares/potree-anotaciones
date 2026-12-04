# 0003. Persistencia en SQLite nativo y ficheros en disco

- **Estado:** aceptada
- **Fecha:** 2026-12-04

## Contexto
Se valora la persistencia entre sesiones, ejecutable en local sin instalar servicios.

## Decisión
- Metadatos en **SQLite** con el módulo nativo `node:sqlite` (Node ≥ 22.13). Migraciones con `PRAGMA user_version`, claves foráneas con borrado en cascada y `CHECK` como defensa en profundidad.
- Ficheros en `data/files/` con un UUID como nombre. El nombre original solo se guarda como metadato.

## Alternativas descartadas
- **Fichero JSON:** sin transacciones ni consultas, y con riesgo de corrupción en escrituras concurrentes.
- **`better-sqlite3`:** dependencia nativa que compila en la instalación, más fricción para el revisor.
- **PostgreSQL:** exige instalar o levantar un servicio.
- **Ficheros dentro de la base (BLOB):** la base crece y no se pueden servir en streaming.

## Consecuencias
- Cero servicios externos; `rm -rf data/` reinicia el estado.
- `node:sqlite` muestra un aviso de «experimental»; se silencia en los scripts. El repositorio solo lo usa en `server/infrastructure/`, así que cambiarlo es local.
- Base y ficheros no son atómicos entre sí: al borrar se registran los ficheros huérfanos en vez de fallar (ver la revisión).
