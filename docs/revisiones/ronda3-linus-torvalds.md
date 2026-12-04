# Ronda 3 · Revisión general del agente `linus-torvalds`

> Agente definido en `.claude/agents/linus-torvalds.md`, inspirado en el estilo público de revisión de Linus Torvalds: directo y duro con el código, nunca con las personas. No es esa persona.
> Revisó el commit `3a588b9` completo, ejecutó los tests y reprodujo los fallos con curl y con un navegador real.

**Veredicto del agente:** «No lo aceptaría tal cual. El servidor está razonablemente bien; el controlador del cliente tiene carreras que rompen la interfaz y el manejador de errores convierte errores 4xx en 500.»

## Roto (reproducido) y su arreglo

| # | Problema | Escenario | Arreglo aplicado |
|---|---|---|---|
| 1 | Formulario «zombi» tras guardar | Guardado lento + «Reubicar»: al terminar, la vista de picking restauraba un formulario ya destruido | El formulario queda `inert` mientras guarda; el picking solo restaura la vista si sigue en pantalla |
| 2 | Un guardado antiguo destruía el formulario nuevo | Guardar (lento) → cancelar → nueva anotación: al resolverse el primero se perdía lo escrito | Tras el `await`, el controlador comprueba que el formulario sigue siendo el activo |
| 3 | El bloqueo optimista se podía saltar | El diff se calculaba contra los datos al abrir, pero se enviaba la versión del store al guardar; tras un fallo y un refresco se pisaba la edición ajena sin 409 | Se envía la versión que el usuario tenía delante (`expectedVersion`) |
| 4 | El marcador provisional no se veía al crear | `showDraft` se llamaba antes de abrir el formulario, que lo borraba | Se llama después; el e2e lo comprueba |
| 5 | Errores 4xx de Express acababan en 500 | JSON de 200 kb, URL mal codificada, estático inexistente | El manejador respeta cualquier `error.status` 4xx |
| 6 | Nombre con carácter NUL → 500 | Pasaba el validador y fallaba el `CHECK` de SQLite | El validador rechaza caracteres de control |
| 7 | Descarga con fichero ausente | El 500 salía con `Cache-Control: immutable` y cabeceras de descarga | Las cabeceras se envían al abrir el fichero; guardia `headersSent` |

## Feo, también arreglado

- Subida sin ficheros devolvía `201 []` → ahora `400`.
- `PATCH` sin cambios subía la versión → ahora no crea versión nueva.
- `AttachmentService.delete` devolvía 500 si fallaba el disco tras borrar la fila → registra el huérfano, como al borrar una anotación.
- `data/tmp` no se limpiaba tras una caída → se vacía al arrancar.
- El cliente ignoraba los límites de tamaño y número de ficheros → el editor de adjuntos los aplica antes de subir.
- `SELECT *` en el repositorio de adjuntos → columnas explícitas.
- `runInTransaction` exportado sin necesidad y `logger` inyectado sin usar → corregidos.

## Anotado y no cambiado

- Si una anotación se borra entre la comprobación y el `INSERT` de un adjunto, la clave foránea responde 500 en lugar de 404. Ventana de milisegundos en una aplicación de un solo usuario; sin pérdida de datos.
- `adm-zip` sigue en `dependencies`: `npm run setup` lo necesita aunque se instale sin dependencias de desarrollo.
- `encodeURIComponent` en `filename*` deja `'()*` sin escapar: cosmético.

## Lo que el agente dio por bueno

Tipo de adjunto por bytes, claves UUID, `nosniff` + CSP `sandbox`; `h()` con nodos de texto y el `toString` escapado para el árbol de Potree; `UPDATE … WHERE version = ?` atómico; el picker distingue clic de arrastre y limpia sus listeners; migraciones en transacción.

## No verificado por el agente

Ficheros cercanos a 25 MB, fallos reales de disco (EACCES, ENOSPC), Windows.
