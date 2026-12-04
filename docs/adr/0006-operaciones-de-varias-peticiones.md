# 0006. Fallos a medias en operaciones de varias peticiones

- **Estado:** aceptada
- **Fecha:** 2026-12-04 (surgida de la revisión entre agentes)

## Contexto
Crear una anotación con adjuntos son dos peticiones (alta y subida). Si la subida fallaba, el formulario seguía en modo «crear» y un reintento duplicaba la anotación.

## Decisión
- Si el alta funciona y la subida falla, el store lanza `AttachmentUploadError` con el id creado y la interfaz pasa a **editar** esa anotación.
- En la edición, ante cualquier fallo, el store relee la anotación del servidor antes de propagar el error.
- En el servidor, si falla una subida intermedia se descartan los temporales pendientes.

## Alternativas descartadas
- **Subida única multipart con los campos y los ficheros:** atómico en apariencia, pero mezcla JSON y multipart y complica la validación y la edición.
- **Transacción distribuida o compensación automática (borrar la anotación creada):** pierde lo que el usuario sí guardó.

## Consecuencias
Un reintento nunca duplica ni repite operaciones ya hechas. Cubierto por `test/annotation-store.test.js` y `test/services.test.js`.
