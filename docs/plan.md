# Plan de implementación

Plan seguido con el agente, con el resultado de cada fase. Cada fase terminaba con tests en verde antes de pasar a la siguiente.

| Fase | Trabajo | Verificación | Estado |
|---|---|---|---|
| 0 | Leer el enunciado, inspeccionar Potree 1.8.2 (release, `Annotation`, picking) y proponer arquitectura al candidato | Propuesta validada en conversación | Hecho |
| 1 | Potree como dependencia: script de descarga con hash fijo | `npm run setup` idempotente | Hecho |
| 2 | Servidor por capas: dominio, servicios, SQLite, almacén en disco, rutas | 16 tests de API y de dominio | Hecho |
| 3 | Cliente: adaptadores de Potree (escena, cámara, picking, capa de anotaciones) | Prueba manual en Chromium sin cabeza | Hecho |
| 4 | Store y panel de gestión (listado, formulario, adjuntos, visor de imágenes) | e2e: crear, recargar, editar, borrar | Hecho |
| 5 | Revisión con dos agentes revisores en dos rondas | Actas en `docs/revisiones/` | Hecho |
| 6 | Aplicar los 8 acuerdos de la revisión | 27 tests + e2e | Hecho |
| 7 | Barra lateral del visor básico junto al gestor (ADR 0007) | e2e comprueba el árbol de Potree | Hecho |
| 8 | Documentación: AGENTS.md, spec, ADR, README, registro de uso de IA | Lectura del candidato | Hecho |

## Próximos pasos si el proyecto siguiera

- Validar en el servidor las anotaciones contra la caja envolvente de la nube.
- Miniaturas generadas en el servidor para galerías grandes.
- Export/import de anotaciones en JSON (o GeoJSON con coordenadas de la nube).
- Tests e2e en CI con un runner que tenga WebGL por software.
