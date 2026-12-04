/**
 * Contorno para la barra lateral de Potree 1.8.2 (sin modificar su código):
 * su árbol de escena añade un nodo por cada anotación, pero nunca lo quita al
 * borrarla. Aquí se quita el nodo usando el mapa público `viewer.sidebar.annotationMapping`
 * y la API de jsTree con la que Potree construye ese árbol.
 */
export class PotreeSidebarTree {
  #viewer;

  constructor(viewer) {
    this.#viewer = viewer;
  }

  forget(potreeAnnotation) {
    const mapping = this.#viewer.sidebar?.annotationMapping;
    const nodeId = mapping?.get(potreeAnnotation);
    if (!nodeId) return;
    window.$('#jstree_scene').jstree('delete_node', nodeId);
    mapping.delete(potreeAnnotation);
  }
}
