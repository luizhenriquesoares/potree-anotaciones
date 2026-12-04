# Instrucciones para agentes de IA

Este fichero es el contexto que cualquier agente (Claude Code, Codex, Cursor…) debe leer antes de tocar el repositorio.
`CLAUDE.md` solo apunta aquí para no duplicar reglas.

## Qué es el proyecto

Gestor de anotaciones sobre el visor de nubes de puntos **Potree 1.8.2**. Ver `docs/spec.md` (requisitos) y `docs/adr/` (decisiones).

## Comandos

| Acción | Comando |
|---|---|
| Instalar dependencias | `npm install` |
| Descargar Potree (una vez) | `npm run setup` |
| Arrancar | `npm start` → http://127.0.0.1:3000 |
| Tests unitarios y de API | `npm test` |
| Test e2e (navegador real) | `npx playwright install chromium` y `npm run test:e2e` |

Antes de dar una tarea por terminada: `npm test` en verde; si tocaste `public/`, también `npm run test:e2e`.

## Reglas no negociables

1. **Potree es una dependencia.** Nunca edites `vendor/` (se regenera con `npm run setup`). Solo API pública de Potree.
   Todo uso de `Potree` o de su `viewer` vive en `public/js/viewer/`. Ningún otro fichero del cliente lo importa ni lo referencia.
2. **Regla de dependencia (Clean Architecture).** Servidor: `domain` ← `application` ← `infrastructure` / `http`; solo `container.js` e `index.js` conectan piezas concretas.
   Cliente: `ui/` y `viewer/` no se conocen; ambos dependen de `core/` y se conectan en `main.js` y `core/viewer-sync.js`.
3. **SOLID y clean code.** Una responsabilidad por módulo; dependencias inyectadas por constructor (nada de `new Repositorio()` ni `Date.now()` dentro de un caso de uso);
   interfaces mínimas por consumidor (p. ej. el `viewerPort` de la interfaz); nombres que revelan intención; comentarios solo para el porqué.
4. **Datos del usuario nunca como HTML.** En la interfaz usa `h()` de `ui/dom.js` (crea nodos de texto). En Potree pasa siempre nodos DOM con `textContent`,
   porque `Potree.Annotation` inserta `title` y `description` como HTML.
5. **Adjuntos:** el tipo se decide por los bytes (`server/domain/file-type.js`), no por la extensión. Solo PNG, JPEG, GIF y WebP se sirven en línea; SVG no es imagen.
6. **Errores de dominio, no HTTP.** El dominio lanza `ValidationError`, `NotFoundError` o `ConflictError`; `http/error-handler.js` los traduce.
7. **Tests por capa:** dominio puro, servicios con SQLite en memoria y dobles, API contra el app real con directorio temporal, un escenario e2e.
8. **Idioma:** documentación y mensajes de interfaz en español; código e identificadores en inglés.

## Peculiaridades de Potree 1.8.2 ya comprobadas

Documentadas en `public/js/viewer/potree-annotation-layer.js`:
- `title` y `description` se insertan como HTML (riesgo de XSS).
- `hasView()` lanza un error si falta `cameraPosition` o `cameraTarget`, así que siempre se le da una vista.
- `dispose()` no quita la etiqueta del DOM; hay que llamar a `domElement.remove()`.
- El árbol «Escena» de la barra lateral no quita las anotaciones borradas (`viewer/potree-sidebar-tree.js`) y muestra el título como HTML vía `toString()`.
- La página comparte CSS con la barra lateral de Potree: los estilos propios van siempre bajo `.app-header`, `.manager-panel` o `dialog`.
- `potree.css` define clases genéricas (`.annotation-item`, `.annotation`…): no reutilices esos nombres.

## Cómo trabajar

1. Lee la spec y los ADR relacionados. Si una decisión nueva es relevante, añade un ADR (`docs/adr/NNNN-titulo.md`, plantilla en `docs/adr/0000-plantilla.md`).
2. Cambios pequeños y verificables; tests primero en la capa de dominio y servicios.
3. Para revisar diseño usa los agentes `.claude/agents/robert-martin.md` y `.claude/agents/martin-fowler.md`; para una revisión general que reproduzca fallos, `.claude/agents/linus-torvalds.md`
   (ver `docs/revisiones/` como ejemplo de debate en dos rondas).
4. Registra en `docs/uso-de-ia.md` cualquier decisión en la que el criterio humano corrigió al agente.
