# Gestor de anotaciones sobre Potree

Gestor de anotaciones para nubes de puntos que amplía `Potree.Annotation` **sin modificar Potree**: se usa como dependencia y solo a través de su API pública.
El usuario crea anotaciones con un clic sobre la nube y las gestiona (listado, alta, edición y baja) desde un panel desacoplado del visor.
Cada anotación tiene nombre obligatorio y, de forma opcional, descripción, ficheros e imágenes, que se ven en la propia aplicación. Los datos persisten entre sesiones.

![Listado de anotaciones](docs/img/listado.png)

## Puesta en marcha

Requisitos: **Node.js 22.13 o superior** (usa `node:sqlite`) y conexión a internet la primera vez.

```bash
npm install
npm run setup     # descarga Potree 1.8.2 oficial (~60 MB), verifica su hash y lo deja en vendor/
npm start         # http://127.0.0.1:3000
```

Variables opcionales: `PORT` (3000), `HOST` (127.0.0.1), `DATA_DIR` (`./data`), `MAX_FILE_SIZE_MB` (25), `POTREE_ZIP` (zip local de Potree para instalar sin red).

### Tests

```bash
npm test                         # dominio, servicios, API y store del cliente (35 tests, < 1 s)
npx playwright install chromium  # solo la primera vez
npm run test:e2e                 # escenario completo en un navegador real
```

## Uso

1. **Nueva anotación** y clic sobre la nube (arrastrar sigue moviendo la cámara; Esc cancela).
2. Nombre, descripción e imágenes o ficheros (clic o arrastrar). **Crear anotación**.
3. Clic en una anotación de la lista o en su etiqueta 3D para seleccionarla e ir a su vista. La tarjeta se despliega con la descripción completa, la galería de imágenes, los ficheros y la posición.
4. **Editar** permite reubicarla, guardar la vista actual de la cámara y añadir o quitar adjuntos. Las imágenes se abren a pantalla completa.
5. El selector **Escena** cambia de nube; cada escena tiene sus anotaciones.
6. A la izquierda está la barra lateral del visor básico de Potree (medición, recorte, navegación…); se pliega con el botón ☰.

| Estado vacío | Elegir el punto | Formulario |
|---|---|---|
| ![Estado vacío](docs/img/vacio.png) | ![Elegir punto](docs/img/elegir-punto.png) | ![Formulario](docs/img/edicion.png) |

## Arquitectura

```mermaid
flowchart LR
  subgraph Navegador
    UI["ui/<br/>panel de gestión"] -->|operaciones| Store["core/AnnotationStore<br/>estado + eventos"]
    Store -->|eventos| Sync["core/viewer-sync"]
    Sync --> Layer["viewer/<br/>adaptadores de Potree"]
    Layer -->|clic en etiqueta| Store
    UI -->|viewerPort| Layer
    Layer --> Potree[("Potree 1.8.2<br/>API pública")]
    Store --> Api["core/AnnotationApi"]
  end
  Api -->|REST + multipart| HTTP
  subgraph "Servidor Node.js"
    HTTP["http/<br/>Express"] --> Services["application/<br/>servicios"]
    Services --> Domain["domain/<br/>validación, errores"]
    Services --> Repo["infrastructure/<br/>SQLite"]
    Services --> Files["infrastructure/<br/>ficheros en disco"]
  end
```

- **El panel no conoce Potree.** Trabaja con el store y con un puerto mínimo del visor (`pickPoint`, `getCurrentView`, `showDraft`, `clearDraft`).
- **El visor no conoce el panel.** Escucha los eventos del store; los clics en las etiquetas 3D seleccionan en el store.
- **El servidor sigue la regla de dependencia:** el dominio no conoce HTTP ni SQL; los servicios reciben repositorios, almacén, reloj y generador de ids por constructor.

```
server/
  domain/          validación, errores de dominio, detección de tipo por bytes
  application/     AnnotationService, AttachmentService
  infrastructure/  SQLite (repositorios, migraciones) y almacén en disco
  http/            rutas, presentadores, subida, traducción de errores
  container.js     composición de dependencias
public/js/
  viewer/          único código que usa Potree
  core/            store, cliente HTTP, sincronización con el visor
  ui/              listado, formulario, adjuntos, visor de imágenes
scripts/setup-potree.mjs   descarga y verifica Potree
```

## Decisiones principales

| Decisión | Por qué | ADR |
|---|---|---|
| Potree se descarga de la release oficial con hash fijo | No hay paquete npm oficial; así es imposible modificarlo sin que se note | [0001](docs/adr/0001-potree-como-dependencia.md) |
| Capas con puertos y adaptadores en cliente y servidor | Desacoplar la interfaz del visor y aislar Potree, SQLite y Express | [0002](docs/adr/0002-arquitectura-en-capas.md) |
| SQLite nativo + ficheros en disco | Persistencia real sin instalar servicios | [0003](docs/adr/0003-persistencia-sqlite-y-disco.md) |
| Punto de partida: el visor básico de Potree, con su barra lateral | Es lo que sugiere el enunciado; el gestor convive con las herramientas de Potree | [0007](docs/adr/0007-visor-basico-con-barra-lateral.md) |
| Texto sin HTML y adjuntos tipados por sus bytes | Potree inserta título y descripción como HTML (XSS) | [0004](docs/adr/0004-seguridad-de-contenido.md) |
| Bloqueo optimista con `version` | Dos pestañas no se pisan sin aviso | [0005](docs/adr/0005-bloqueo-optimista.md) |
| Fallos a medias sin duplicados | Alta y subida son dos peticiones | [0006](docs/adr/0006-operaciones-de-varias-peticiones.md) |

Peculiaridades de Potree 1.8.2 encontradas y resueltas desde fuera: `title`/`description` como HTML, `hasView()` falla sin cámara, `dispose()` no quita la etiqueta del DOM, el árbol de la barra lateral no quita las anotaciones borradas y `potree.css` define clases genéricas (`.annotation-item`).

## Metodología con agentes de IA

| Fichero | Contenido |
|---|---|
| [AGENTS.md](AGENTS.md) | Instrucciones y reglas para cualquier agente (CLAUDE.md apunta aquí) |
| [docs/spec.md](docs/spec.md) | Requisitos, suposiciones, modelo de datos y API |
| [docs/plan.md](docs/plan.md) | Fases de implementación y verificación |
| [docs/adr/](docs/adr/) | Registro de decisiones |
| [.claude/agents/](.claude/agents/) | Agentes revisores `robert-martin`, `martin-fowler` y `linus-torvalds` |
| [docs/revisiones/](docs/revisiones/) | Tres rondas de revisión y los cambios aplicados |
| [docs/uso-de-ia.md](docs/uso-de-ia.md) | Cómo se usaron los agentes y qué se corrigió |

## Limitaciones conocidas

- Sin usuarios ni permisos (fuera del enunciado); el servidor escucha solo en local.
- Escenas fijas: las dos nubes de ejemplo de Potree.
- Descripciones en texto plano.
- Añadir o quitar adjuntos no cuenta como edición para el bloqueo optimista.
