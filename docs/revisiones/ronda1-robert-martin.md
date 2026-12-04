# Ronda 1 · Revisión del agente `robert-martin`

> Agente definido en `.claude/agents/robert-martin.md`, inspirado en los criterios publicados de Robert C. Martin. No es esa persona.
> Revisó el commit `8edb8c2`.

## Revisión (criterios de *Clean Code*, *Clean Architecture* y SOLID)

`npm test`: 16/16 en verde. No ejecutó e2e.

### Lo que está bien
- **Regla de dependencia respetada.** `domain/` no importa nada externo, `application/` solo importa `domain/`, e `infrastructure/` y `http/` no se importan entre sí. Las piezas concretas solo se conectan en `container.js` y `main.js`.
- **DIP real.** Los servicios reciben repositorios, almacén, reloj e `idGenerator` por constructor. El dominio no conoce HTTP y `error-handler.js` traduce sus errores.
- **Potree está tras un límite.** Solo `public/js/viewer/` lo toca. `AnnotationManager` recibe un puerto mínimo (ISP) y `viewer-sync.js` es el único que une store y visor.
- **Nombres claros y funciones cortas.** Los comentarios explican el porqué y no el qué.

### Hallazgos

**Importante**
1. `annotation-store.js` + `annotation-manager.js`: si la creación funciona pero la subida de adjuntos falla, el formulario sigue en modo «crear» y un reintento **duplica** la anotación. Propuesta: pasar a modo edición de la anotación ya creada.
2. `test/annotations-api.test.js`: «persiste entre reinicios del servidor» no reinicia nada. Propuesta: segundo contenedor sobre el mismo `DATA_DIR`.
3. Las capas no tienen tests propios: los servicios admiten dobles pero ningún test los usa; tampoco hay tests de `AnnotationStore` ni de `changedFields`.
4. `e2e/annotation-flow.test.js`: los tests dependen del orden (F.I.R.S.T.). Si es un único escenario, que sea un único `it`.

**Menor**
5. `attachment-service.js`: si un `#add` intermedio falla, quedan temporales sin limpiar.
6. `annotation-service.js`: si borrar ficheros falla tras borrar la fila, se devuelve 500 aunque la anotación ya no exista. Registrar y no propagar.
7. DRY: el máximo de 120 caracteres está en validador, `CHECK` SQL y formulario. Exponerlo en `/api/config`.
8. Los adjuntos no incrementan `version`: documentarlo.
9. `update` llama a `get(id)` hasta tres veces.
10. Nombres: el puerto `picker` ofrece más que picking (`viewerPort`); `core/viewer-sync.js` es composición, no núcleo.
11. `window.__annotationApp` existe solo para tests.
12. Cambiar rápido de escena no cancela la carga anterior.
13. `presentConflictDetails` conoce la forma interna de `ConflictError.details`.

### Lo que no pediría (sobreingeniería)
- Entidades ricas para un CRUD.
- Interfaces formales para repositorios en JS.
- Un caso de uso por clase.
