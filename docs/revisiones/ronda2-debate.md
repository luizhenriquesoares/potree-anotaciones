# Ronda 2 · Debate entre `robert-martin` y `martin-fowler`

> Cada agente leyó su revisión y la del otro (ronda 1) y respondió punto por punto. Agentes inspirados en criterios publicados; no son esas personas.

## `robert-martin` responde a `martin-fowler`

- **Concede** el fallo parcial en edición (`update` borra adjuntos y luego sube; un reintento recibe 404). Lo agrupa con el duplicado al crear: una operación de usuario con varias peticiones necesita estado coherente cuando falla a medias.
- **(a) Inyectar a cada servicio solo lo que usa:** discrepa. Ambos servicios usan las cinco dependencias; ISP no se incumple. Cambiarlo cuando un servicio deje de usar algo.
- **(b) Dobles o SQLite real:** las dos cosas. SQLite temporal prueba el SQL de verdad (incluido `WHERE version`); los dobles sirven para provocar fallos del almacén y fijar reloj e ids. En el cliente, `AnnotationStore` con un `api-client` falso.
- **(c) Extraer `PickingSession`:** esperar; son ~15 líneas sin un segundo motivo de cambio.
- **(d) Validar `sceneId` contra el catálogo:** más prioridad que la que le da el otro: hoy se guardan anotaciones huérfanas. Inyectar la lista de escenas al servicio sin que el dominio importe la configuración.

## `martin-fowler` responde a `robert-martin`

- **Concede** los temporales sin limpiar si falla un `#add` intermedio, que los adjuntos no incrementan `version` (documentarlo), el `get(id)` repetido y la carrera al cambiar de escena.
- **(a) e2e dependiente del orden:** de acuerdo en el diagnóstico; el remedio honesto es un único escenario con pasos con nombre, no cuatro tests que arranquen WebGL cada uno.
- **(b) `picker` → `viewerPort`:** sí (el nombre engaña). Mover `viewer-sync.js`: no, no aporta.
- **(c) Error al borrar ficheros tras borrar la fila:** de acuerdo con registrar y no propagar (`Promise.allSettled` + `warn`); `rm({force:true})` ya tolera ficheros inexistentes.
- **(d) `window.__annotationApp` tras un flag:** YAGNI para una app local.

## Acuerdo final (aplicado en el commit siguiente)

| # | Cambio | Origen |
|---|---|---|
| 1 | Fallo parcial: si al crear falla la subida, el formulario pasa a editar la anotación creada; en edición se refresca el store también al fallar | ambos |
| 2 | Test real de persistencia: cerrar y reabrir el contenedor sobre el mismo `DATA_DIR` | ambos |
| 3 | Tests unitarios de `AnnotationStore` y `changedFields` con API falsa | ambos |
| 4 | Tests de servicios con almacén que falla; limpieza de temporales en `finally` y `allSettled` + `warn` al borrar | robert-martin, aceptado por martin-fowler |
| 5 | Validar `sceneId` contra el catálogo de escenas inyectado | robert-martin |
| 6 | e2e como un único escenario con pasos y esperas por condición | ambos |
| 7 | Renombrar `picker` → `viewerPort`; documentar que los adjuntos no cambian `version`; evitar `get(id)` repetido | ambos |
| 8 | Límites (nombre, descripción, ficheros) expuestos en `/api/config` y leídos por el formulario | ambos |

**Descartado por consenso:** *Domain Model* rico, interfaces formales de repositorio, un caso de uso por clase, extraer `PickingSession` ahora, mover `viewer-sync.js`, flag para `window.__annotationApp`.
