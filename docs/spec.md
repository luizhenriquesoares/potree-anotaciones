# Especificación

## Objetivo

Un gestor de anotaciones que amplía `Potree.Annotation` sin modificar Potree. El usuario crea anotaciones con un clic sobre la nube de puntos y las gestiona desde un panel desacoplado del visor.

## Requisitos del enunciado (confirmados)

| ID | Requisito | Dónde se cumple |
|---|---|---|
| R1 | Potree como dependencia y solo su API pública, partiendo del visor básico | `scripts/setup-potree.mjs`, `public/js/viewer/`, ADR 0007 |
| R2 | Crear anotaciones de forma interactiva sobre la nube | `viewer/potree-point-picker.js` |
| R3 | Interfaz de gestión desacoplada del visor | `public/js/ui/` (no importa Potree), `core/annotation-store.js` |
| R4 | Listado con alta, edición y baja | `ui/annotation-list-view.js`, `ui/annotation-form-view.js` |
| R5 | Nombre obligatorio | `server/domain/annotation-validator.js`, formulario, `CHECK` SQL |
| R6 | Descripción, ficheros e imágenes opcionales; imágenes visibles en la solución | `ui/attachments-editor.js`, `ui/image-lightbox.js` |
| R7 | JS vanilla en cliente, Node.js en servidor | Sin framework ni build en el cliente; Express en el servidor |
| R8 | Persistencia entre sesiones, sin usuarios | SQLite + ficheros en `data/` |
| R9 | Desarrollo con agentes y ficheros metodológicos | `AGENTS.md`, `docs/` |
| R10 | Repositorio ejecutable en local con el README | `README.md` |

## Suposiciones (decididas por el candidato)

- **Un solo usuario a la vez**, pero puede haber varias pestañas: se protege la edición con bloqueo optimista (ADR 0005).
- **Escenas fijas:** dos nubes de ejemplo de la release de Potree. Cada anotación pertenece a una escena (`sceneId`). Cargar nubes propias queda fuera de alcance.
- **Tamaño de adjuntos:** hasta 25 MB por fichero y 10 por subida (configurable con `MAX_FILE_SIZE_MB`).
- **Uso local:** el servidor escucha en `127.0.0.1`. No hay autenticación porque el enunciado excluye la gestión de usuarios.

## Modelo de datos

```
Annotation                          Attachment
──────────                          ──────────
id            uuid                  id             uuid
sceneId       texto (catálogo)      annotationId   → Annotation (borrado en cascada)
name          1..120, obligatorio   kind           image | file  (por los bytes)
description   0..5000               originalName   texto saneado
position      {x, y, z}             mimeType       detectado o application/octet-stream
camera        {position, target}?   sizeBytes      entero
version       entero (bloqueo)      storageKey     uuid del fichero en disco (no se expone)
createdAt / updatedAt               createdAt
```

`camera` guarda la vista desde la que se creó la anotación para volver a ella al seleccionarla.

## API REST

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/config` | Escenas y límites de validación |
| GET | `/api/annotations?sceneId=` | Listado de una escena, con adjuntos |
| POST | `/api/annotations` | Alta (`201`) |
| GET | `/api/annotations/:id` | Detalle |
| PATCH | `/api/annotations/:id` | Edición parcial; exige `version`; `409` si cambió |
| DELETE | `/api/annotations/:id` | Baja con sus adjuntos (`204`) |
| POST | `/api/annotations/:id/attachments` | Subida multipart (`files`) |
| GET | `/api/attachments/:id/content` | Imagen en línea o descarga forzada |
| DELETE | `/api/attachments/:id` | Quitar un adjunto |

Errores: `{ "error": "mensaje", "details": {...} }` con `400`, `404`, `409`, `413` o `500`.

## Flujos de usuario

1. **Alta:** «Nueva anotación» → clic sobre la nube (Esc cancela) → aparece un marcador provisional → nombre, descripción y adjuntos → «Crear».
2. **Selección:** clic en la lista o en la etiqueta 3D → se resalta en ambos lados y la cámara vuela a la vista guardada.
3. **Edición:** cambiar campos, reubicar con otro clic, capturar la vista actual, añadir o quitar adjuntos. Nada se aplica hasta «Guardar»; «Cancelar» lo descarta todo.
4. **Baja:** confirmación modal con el número de adjuntos que se borrarán.

## Fuera de alcance

Usuarios y permisos, anotaciones jerárquicas, medidas o volúmenes, carga de nubes propias, despliegue.
