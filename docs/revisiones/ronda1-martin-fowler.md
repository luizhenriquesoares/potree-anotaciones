# Ronda 1 · Revisión del agente `martin-fowler`

> Agente definido en `.claude/agents/martin-fowler.md`, inspirado en los criterios publicados de Martin Fowler. No es esa persona.
> Revisó el commit `8edb8c2`.

## Revisión con criterios de *Refactoring* y *PoEAA*

**Lo que está bien.** El diseño encaja con el tamaño del problema: **Service Layer** fino, **Repository** que hace de **Data Mapper**, **Optimistic Offline Lock** con su intención original (`WHERE id = :id AND version = :version`, 409 con el estado actual, `changedFields` para no pisar campos ajenos). Potree está aislado tras **Gateways** en `public/js/viewer/` con sus rarezas documentadas. El puerto del visor es una *Separated Interface* mínima. No hay capas que no se paguen.

### Hallazgos
**Alto.** Una operación de usuario son varias peticiones sin compensación (`annotation-store.js`): `create` + subida puede duplicar al reintentar; `update` borra adjuntos antes de subir y un reintento recibe 404. Refactorización: tras el `create`, pasar a modo edición del id creado y filtrar ids ya borrados.

**Medio.** Test «persiste entre reinicios» con nombre engañoso; hacer `createContainer` → `close` → `createContainer`.

**Medio.** Pirámide sin base en el cliente: `AnnotationStore`, `changedFields` y `AttachmentsEditor` solo los cubre el e2e (lento, WebGL, `waitForTimeout`). `clock` e `idGenerator` se inyectan pero ningún test usa fakes.

**Medio.** Duplicated Code / Shotgun Surgery: límite de 120 en tres capas. Exponer límites en `/api/config`.

**Bajo.** `presentConflictDetails` en la composición (Feature Envy). **Bajo.** Constructores duplicados en los servicios; inyectar a cada uno solo lo que usa. **Bajo.** `sceneId` no se valida contra el catálogo de escenas. **Bajo.** Cambio de escena no atómico. **Bajo.** `AnnotationManager` roza Divergent Change; extraer `PickingSession` si crece.

### Prioridades
- **Ahora:** fallo parcial en alta/edición, test real de persistencia, tests unitarios del store.
- **Si crece:** límites vía config, presenters por error, catálogo de escenas, dividir `AnnotationManager`.
- **No haría:** un *Domain Model* rico. Transaction Script sobre Service Layer es lo correcto aquí (YAGNI).
