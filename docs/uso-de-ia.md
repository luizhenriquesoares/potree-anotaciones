# Uso de agentes de IA

## Herramientas

- **Claude Code** (modelo Claude Opus) como agente principal: lectura del código de Potree, implementación, tests y documentación.
- **Tres subagentes revisores** definidos en `.claude/agents/`: `robert-martin` y `martin-fowler` (diseño) y `linus-torvalds` (revisión general, directa y con reproducción de fallos), inspirados en los criterios publicados de esos autores. No son esas personas: son perfiles de revisión con criterios explícitos.
- **Una skill de Clean Architecture** creada al inicio para que el agente aplicara siempre la misma regla de dependencia y el mismo checklist de revisión.
- **Playwright + Chromium sin cabeza** para que el agente viera la aplicación (capturas) y la probara de verdad, no solo los tests unitarios.

## Criterios de uso

1. **El candidato decide, el agente propone.** Antes de escribir código, el agente presentó arquitectura, modelo de datos y alcance; el candidato fijó las reglas (SOLID, clean code, documentación en español).
2. **Contexto explícito.** Las reglas viven en `AGENTS.md`, no en la memoria de una conversación. Cualquier agente nuevo parte del mismo punto.
3. **Nada se da por bueno sin evidencia.** Cada fase acaba con tests en verde y, si toca la interfaz, con una captura revisada.
4. **Leer la dependencia antes de usarla.** El agente leyó el código fuente de `Potree.Annotation` en vez de fiarse de ejemplos o de memoria.
5. **Revisión independiente.** Los revisores reciben el código, no las conclusiones del autor, y debaten entre ellos antes de cambiar nada.

## Registro de lo que salió de cada paso

| Paso | Qué hizo el agente | Qué se corrigió o decidió |
|---|---|---|
| Investigación | Comprobó que el paquete npm `potree` no es oficial y que la etiqueta `1.8.2` no trae `build/` | Se descarga la release oficial con hash fijo (ADR 0001) |
| Lectura de Potree | Encontró que `title`/`description` se insertan como HTML, que `hasView()` falla sin cámara y que `dispose()` no quita la etiqueta | Contornos documentados en `potree-annotation-layer.js` sin tocar Potree (ADR 0004) |
| Propuesta | Arquitectura en capas, SQLite, bloqueo optimista | El candidato pidió **SOLID y clean code** como regla fija y documentación en español |
| Primera captura | El agente vio `falsefalse` en el formulario: valores `false` convertidos en texto | Se añadió `replaceContent()` que ignora hijos falsy |
| Segunda captura | Las filas de la lista se veían semitransparentes | `potree.css` ya define `.annotation-item`; se renombró a `.annotation-row` y se anotó en `AGENTS.md` |
| Revisión ronda 1 | Ambos revisores encontraron, por separado, el duplicado al reintentar tras un fallo de subida | ADR 0006 |
| Revisión ronda 2 | Debatieron 8 puntos; acordaron 8 cambios y descartaron 6 por sobreingeniería | Ver `docs/revisiones/ronda2-debate.md` |
| Prueba del candidato | La primera versión no cargaba la barra lateral del visor básico | El candidato lo detectó al compararla con `viewer.html`; se añadió con dos contornos (ADR 0007) |
| Revisión de interfaz | El candidato pidió rediseñar el panel con criterio de UI/UX | Estado vacío guiado, tarjetas con miniatura y detalle desplegable, paso «elige el punto», formulario por secciones con acciones fijas |
| Revisión ronda 3 | El agente `linus-torvalds` reprodujo 7 fallos reales (carreras en el formulario, bloqueo optimista saltable, 4xx convertidos en 500) | Todos corregidos con tests; ver `docs/revisiones/ronda3-linus-torvalds.md` |
| Tests | Un test se llamaba «persiste entre reinicios» sin reiniciar nada (lo señalaron los revisores) | Test real que cierra y reabre el contenedor sobre el mismo directorio |

## Lo que no se delegó

- Las decisiones de alcance (qué queda fuera) y el idioma de entrega.
- Aceptar o rechazar cada hallazgo de los revisores: se aplicó lo que ambos acordaron y se descartó lo que añadía complejidad sin necesidad.
- La verificación final: ejecución local siguiendo el README.
