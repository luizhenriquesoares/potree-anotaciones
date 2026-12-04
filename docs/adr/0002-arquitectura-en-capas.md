# 0002. Arquitectura en capas con puertos y adaptadores

- **Estado:** aceptada
- **Fecha:** 2026-12-04

## Contexto
El enunciado pide una interfaz de gestión desacoplada del visor y solo API pública de Potree. El candidato exige SOLID y clean code.
El proyecto es pequeño, así que la estructura debe pagarse a sí misma.

## Decisión
**Servidor:** `domain` (validación, errores, detección de tipo) ← `application` (servicios con dependencias inyectadas)
← `infrastructure` (SQLite, disco) y `http` (Express). `container.js` es el único punto que crea piezas concretas.

**Cliente**, tres zonas que no se conocen entre sí:
- `viewer/`: adaptadores de Potree (escena, cámara, selección de puntos, capa de anotaciones). Único código que toca `Potree`.
- `core/`: `AnnotationStore` (estado y eventos) y `AnnotationApi` (HTTP).
- `ui/`: panel de gestión. Recibe el store y un `viewerPort` mínimo (`pickPoint`, `getCurrentView`, `showDraft`, `clearDraft`).

`main.js` y `core/viewer-sync.js` las conectan: los eventos del store actualizan el visor y los clics en 3D seleccionan en el store.

## Alternativas descartadas
- **Panel que llama a Potree directamente:** acopla la interfaz al visor, justo lo que el enunciado pide evitar.
- **Framework de cliente (React, Vue):** el enunciado prefiere JS vanilla; con módulos ES y un helper `h()` basta.
- **Modelo de dominio rico, un caso de uso por clase, interfaces formales:** sobreingeniería para un CRUD (consenso de la revisión, `docs/revisiones/`).
- **Gestionar las anotaciones dentro de la barra lateral de Potree:** su árbol de escena no está pensado para altas, edición ni adjuntos, y ataría la interfaz al visor. La barra lateral se conserva como herramientas del visor (ver ADR 0007).

## Consecuencias
- La interfaz podría montarse sobre otro visor implementando el mismo `viewerPort`.
- Más ficheros que una solución de un solo script, pero cada uno con una responsabilidad.
