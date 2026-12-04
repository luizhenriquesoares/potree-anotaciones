# 0007. Partir del visor básico de Potree, con su barra lateral

- **Estado:** aceptada
- **Fecha:** 2026-12-04 (revisión del candidato tras probar la primera versión)

## Contexto
El enunciado sugiere tomar como punto de partida el visor básico (`examples/viewer.html`). La primera versión creaba el mismo `Potree.Viewer`
pero sin `viewer.loadGUI()`, es decir, sin la barra lateral de herramientas (medición, recorte, navegación, árbol de escena).
Quien conoce el visor básico la echaría en falta.

## Decisión
- `index.html` carga las mismas dependencias y en el mismo orden que `viewer.html`, y `potree-viewer-factory.js` llama a `viewer.loadGUI()` y abre la barra al arrancar.
- El panel de gestión propio queda a la derecha; la barra de Potree, a la izquierda. Son independientes.
- Dos contornos, sin tocar Potree:
  - El árbol «Escena» de la barra nunca quita el nodo de una anotación borrada. `viewer/potree-sidebar-tree.js` lo quita usando `viewer.sidebar.annotationMapping` y la API de jsTree.
  - Ese árbol interpreta el título como HTML a través de `toString()`: el nodo de título devuelve su texto escapado.
- La barra solo sigue las anotaciones de la escena con la que arrancó, así que cambiar de escena recarga la página (`?scene=`).
- Los estilos propios se limitan a sus contenedores para no alterar la barra de Potree.

## Alternativas descartadas
- **Sin barra lateral:** más limpio, pero se aleja del punto de partida que propone el enunciado y pierde las herramientas del visor.
- **Añadir el gestor como sección de la barra lateral** (como `examples/custom_sidebar_section.html`): acopla la interfaz al DOM de Potree, contra el requisito de desacoplamiento.
- **Cambiar de escena con `viewer.setScene()`:** el árbol de la barra deja de recibir las anotaciones de la nueva escena.

## Consecuencias
- El visor conserva todas las herramientas de Potree y el gestor convive con ellas.
- `viewer.sidebar.annotationMapping` es una propiedad pública pero no documentada: el contorno está aislado en un fichero y cubierto por el test e2e.
